"""Transforma o arquivo baixado em páginas de texto.

O formato é decidido pelos primeiros bytes e não pela extensão, porque no PNCP é comum um PDF
chegar sem extensão ou um ZIP se chamar "edital.pdf".
"""

import io
import os
import re
import shutil
import subprocess
import threading
import unicodedata
import zipfile
from dataclasses import dataclass, field

import pypdfium2 as pdfium
from PIL.Image import Image

from ..config import get_settings

# O PDFium não aceita uso concorrente, nem em documentos diferentes.
PDFIUM_LOCK = threading.Lock()

MIN_TEXT_CHARS = 25
MAX_ZIP_FILES = 60
MAX_ZIP_BYTES = 400 * 1024 * 1024
DOCX_PAGE_CHARS = 3000


class UnsupportedFile(ValueError):
    pass


@dataclass
class PageText:
    number: int
    text: str
    method: str = "text"


@dataclass
class ExtractedFile:
    filename: str
    data: bytes
    pages: list[PageText] = field(default_factory=list)
    paginated: bool = True


def clean_text(raw: str) -> str:
    text = unicodedata.normalize("NFC", raw)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # U+FFFE é o que o PDFium devolve no lugar do hífen de quebra de linha.
    text = re.sub(r"[\ufffe\u00ad]\n?", "", text)
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]", "", text)
    text = re.sub(r"[ \t\u00a0\u2000-\u200a\u202f]+", " ", text)
    return "\n".join(line.strip() for line in text.split("\n")).strip()


def sniff(data: bytes) -> str:
    if data[:1024].lstrip()[:5] == b"%PDF-":
        return "pdf"
    if data[:4] == b"PK\x03\x04":
        try:
            names = zipfile.ZipFile(io.BytesIO(data)).namelist()
        except zipfile.BadZipFile:
            return "unknown"
        return "docx" if "word/document.xml" in names else "zip"
    return "unknown"


def extract(data: bytes, filename: str) -> list[ExtractedFile]:
    """Devolve um item por documento legível. Um ZIP pode render vários."""
    kind = sniff(data)
    if kind == "pdf":
        return [ExtractedFile(filename, data, read_pdf(data))]
    if kind == "docx":
        return [ExtractedFile(filename, data, read_docx(data), paginated=False)]
    if kind == "zip":
        return _read_zip(data)
    raise UnsupportedFile(f"Formato não suportado: {filename or 'arquivo sem nome'}")


def _read_zip(data: bytes) -> list[ExtractedFile]:
    out: list[ExtractedFile] = []
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        infos = [i for i in z.infolist() if not i.is_dir()]
        if len(infos) > MAX_ZIP_FILES or sum(i.file_size for i in infos) > MAX_ZIP_BYTES:
            raise UnsupportedFile("ZIP grande demais para ser aberto com segurança.")
        for info in infos:
            # Nada é gravado com o nome que veio no ZIP, então não há como escapar do diretório.
            inner = z.read(info)
            if sniff(inner) in ("pdf", "docx"):
                out += extract(inner, info.filename.split("/")[-1])
    if not out:
        raise UnsupportedFile("O ZIP não tem PDF nem DOCX.")
    return out


def read_pdf(data: bytes) -> list[PageText]:
    """A trava é solta entre as páginas e durante o OCR, para a interface continuar abrindo documentos."""
    pages: list[PageText] = []
    with PDFIUM_LOCK:
        try:
            pdf = pdfium.PdfDocument(data)
        except pdfium.PdfiumError as e:
            raise UnsupportedFile(f"PDF ilegível ou protegido: {e}") from e
        total = len(pdf)
    try:
        for i in range(total):
            image = None
            with PDFIUM_LOCK:
                page = pdf[i]
                textpage = page.get_textpage()
                text = clean_text(textpage.get_text_range())
                short = len(re.sub(r"\s", "", text)) < MIN_TEXT_CHARS
                if short and ocr_available():
                    image = page.render(scale=200 / 72, grayscale=True).to_pil()
                textpage.close()
                page.close()
            method = "text"
            if short:
                recognized = clean_text(_ocr(image)) if image else ""
                if len(recognized) > len(text):
                    text, method = recognized, "ocr"
                elif not text:
                    method = "empty"
            pages.append(PageText(i + 1, text, method))
    finally:
        with PDFIUM_LOCK:
            pdf.close()
    return pages


def ocr_available() -> bool:
    return get_settings().ocr_enabled and shutil.which("tesseract") is not None


def _ocr(image: Image) -> str:
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    try:
        r = subprocess.run(  # noqa: S603
            ["tesseract", "-", "-", "-l", "por", "--psm", "3"],  # noqa: S607
            input=buf.getvalue(),
            capture_output=True,
            timeout=120,
            check=False,
            # Com várias threads o Tesseract disputa núcleos com o modelo e fica muito mais lento.
            env={**os.environ, "OMP_THREAD_LIMIT": "1"},
        )
    except subprocess.TimeoutExpired:
        return ""
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else ""


def read_docx(data: bytes) -> list[PageText]:
    """DOCX não guarda página. O texto é cortado em blocos e a interface mostra "bloco", não "página"."""
    import docx
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    lines: list[str] = []
    for block in docx.Document(io.BytesIO(data)).iter_inner_content():
        if isinstance(block, Paragraph):
            lines.append(block.text)
        elif isinstance(block, Table):
            lines += [" | ".join(c.text.strip() for c in row.cells) for row in block.rows]
    pages, current, size = [], [], 0
    for line in lines:
        if size + len(line) > DOCX_PAGE_CHARS and current:
            pages.append("\n".join(current))
            current, size = [], 0
        current.append(line)
        size += len(line) + 1
    if current:
        pages.append("\n".join(current))
    return [PageText(i + 1, clean_text(t)) for i, t in enumerate(pages)]


def squash(text: str) -> tuple[str, list[int]]:
    """Remove tudo que não é letra ou número e guarda a posição original de cada caractere."""
    chars, index = [], []
    for i, ch in enumerate(text):
        for c in unicodedata.normalize("NFKD", ch):
            if c.isalnum():
                chars.append(c.lower())
                index.append(i)
    return "".join(chars), index


def locate_on_page(data: bytes, page_number: int, page_text: str, start: int, end: int) -> list[list[float]]:
    """Retângulos do trecho na página, em fração da largura e da altura (x0, y0, x1, y1)."""
    target, _ = squash(page_text[start:end])
    if not target:
        return []
    # O mesmo trecho pode se repetir na página: conta quantas vezes ele apareceu antes desta posição.
    occurrence = squash(page_text[:start])[0].count(target)
    with PDFIUM_LOCK:
        pdf = pdfium.PdfDocument(data)
        try:
            page = pdf[page_number - 1]
            width, height = page.get_size()
            textpage = page.get_textpage()
            squashed, index = squash(textpage.get_text_range())
            at = squashed.find(target)
            while occurrence and at >= 0:
                following = squashed.find(target, at + 1)
                if following < 0:
                    break
                at, occurrence = following, occurrence - 1
            if at < 0:
                return []
            first, last = index[at], index[at + len(target) - 1]
            rects = []
            for i in range(textpage.count_rects(first, last - first + 1)):
                left, bottom, right, top = textpage.get_rect(i)
                rects.append([left / width, 1 - top / height, right / width, 1 - bottom / height])
            return rects
        finally:
            pdf.close()


def render_page(data: bytes, page_number: int, scale: float = 1.6) -> bytes:
    with PDFIUM_LOCK:
        pdf = pdfium.PdfDocument(data)
        try:
            image = pdf[page_number - 1].render(scale=scale).to_pil()
        finally:
            pdf.close()
    buf = io.BytesIO()
    image.convert("RGB").save(buf, format="WEBP", quality=80)
    return buf.getvalue()

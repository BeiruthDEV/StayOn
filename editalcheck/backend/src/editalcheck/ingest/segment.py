"""Divide as páginas em segmentos (a menor unidade citável) e agrupa segmentos em trechos de busca.

Um segmento guarda a página e as posições exatas no texto original. O modelo só aponta números de
segmento, e o texto citado sai sempre do banco, nunca do modelo.
"""

import re
from collections import Counter
from dataclasses import dataclass, field

from .extract import PageText

CLAUSE = re.compile(r"^(?:\d{1,2}(?:\.\d{1,3})+\.?|\d{1,2}[.)\-–])\s*[A-Za-zÀ-ÿ\"“(]")
ITEM = re.compile(r"^(?:[a-z]{1,2}[.)]|[a-z]\s?[-–]|[IVXL]{1,5}\s?[-–.)]|[•●▪\-–])\s+\S")
LABEL = re.compile(r"^(?:CL[ÁA]USULA\s|PAR[ÁA]GRAFO\s|§|Art\.?\s?\d)", re.IGNORECASE)
ANNEX = re.compile(r"^(?:ANEXO|AP[ÊE]NDICE)\s+(?:[IVXL]+|\d+|[A-Z])\b", re.IGNORECASE)
PART = re.compile(
    r"^(?:TERMO DE REFER[ÊE]NCIA|MINUTA D[EOA] (?:TERMO DE )?CONTRATO|ESTUDO T[ÉE]CNICO PRELIMINAR"
    r"|MINUTA DA ATA.*|MODELO DE (?:PROPOSTA|DECLARA[ÇC][ÃA]O).*)\s*$",
    re.IGNORECASE,
)
HEADING = re.compile(r"^(?:\d{1,2}\s?[.)\-–]?\s+|CL[ÁA]USULA\s+)[^a-zà-ÿ]{4,110}$")
SENTENCE_END = re.compile(r"(?<=[.;:])\s+(?=[A-ZÀ-Ý0-9“\"])")

MAX_SEGMENT = 600
TARGET_CHUNK = 900
MAX_CHUNK = 1400


@dataclass
class Segment:
    page: int
    start: int
    end: int
    text: str
    heading: int = 0  # 1: anexo ou parte do documento, 2: seção numerada


@dataclass
class ChunkDraft:
    section: str
    segments: list[Segment] = field(default_factory=list)

    @property
    def text(self) -> str:
        return "\n".join(s.text for s in self.segments)

    @property
    def size(self) -> int:
        return sum(len(s.text) + 1 for s in self.segments)


def _mask(line: str) -> str:
    return re.sub(r"\d+", "#", line.lower()).strip()


def repeated_lines(pages: list[PageText], edge: int = 5) -> set[str]:
    """Cabeçalhos e rodapés: linhas que se repetem nas bordas de boa parte das páginas."""
    if len(pages) < 4:
        return set()
    seen: Counter[str] = Counter()
    for p in pages:
        lines = [ln for ln in p.text.split("\n") if ln]
        seen.update({_mask(ln) for ln in lines[:edge] + lines[-edge:]})
    limit = max(3, len(pages) * 0.4)
    return {m for m, n in seen.items() if n >= limit}


def _starts_block(line: str) -> bool:
    return bool(
        CLAUSE.match(line)
        or ITEM.match(line)
        or LABEL.match(line)
        or HEADING.match(line)
        or ANNEX.match(line)
        or PART.match(line)
    )


def _heading_level(text: str) -> int:
    if len(text) <= 120 and (PART.match(text) or (ANNEX.match(text) and not text.endswith((".", ";", ",")))):
        return 1
    return 2 if HEADING.match(text) else 0


def segment_page(page: PageText, skip: set[str]) -> list[Segment]:
    blocks: list[list[tuple[int, str]]] = []
    offset = 0
    previous = ""
    for line in page.text.split("\n"):
        at, offset = offset, offset + len(line) + 1
        if (
            not line
            or _mask(line) in skip
            or re.fullmatch(r"(?:p[áa]gina\s*)?\d+(?:\s*(?:/|de)\s*\d+)?", line, re.I)
        ):
            previous = "" if not line else previous
            continue
        # Linha nova vira bloco novo se começa cláusula ou se a anterior já tinha fechado a frase.
        closed = not previous or previous.endswith((".", ";", ":")) or _heading_level(previous) > 0
        if not blocks or _starts_block(line) or (closed and (line[0].isupper() or line[0].isdigit())):
            blocks.append([])
        blocks[-1].append((at, line))
        previous = line

    out: list[Segment] = []
    for block in blocks:
        start, end = block[0][0], block[-1][0] + len(block[-1][1])
        for s, e in _split_long(page.text, start, end):
            text = re.sub(r"\s+", " ", page.text[s:e]).strip()
            if re.search(r"\w{2}", text):
                out.append(Segment(page.number, s, e, text, _heading_level(text)))
    return out


def _split_long(text: str, start: int, end: int) -> list[tuple[int, int]]:
    if end - start <= MAX_SEGMENT:
        return [(start, end)]
    cuts = [start + m.start() for m in SENTENCE_END.finditer(text[start:end])]
    spans, at = [], start
    while end - at > MAX_SEGMENT:
        options = [c for c in cuts if at + 80 < c <= at + MAX_SEGMENT]
        if options:
            cut = options[-1]
        else:
            space = max(
                text.rfind(" ", at + 80, at + MAX_SEGMENT), text.rfind("\n", at + 80, at + MAX_SEGMENT)
            )
            cut = space if space > at else at + MAX_SEGMENT
        spans.append((at, cut))
        at = cut + len(text[cut:end]) - len(text[cut:end].lstrip())
    spans.append((at, end))
    return [(s, e) for s, e in spans if e > s]


def segment_document(pages: list[PageText]) -> list[Segment]:
    skip = repeated_lines(pages)
    return [s for p in pages for s in segment_page(p, skip)]


def build_chunks(segments: list[Segment], title: str = "") -> list[ChunkDraft]:
    """Junta segmentos vizinhos sem misturar seções. Quando o trecho enche, começa outro."""
    chunks: list[ChunkDraft] = []
    part, section = "", ""
    for s in segments:
        if s.heading == 1:
            part, section = s.text[:110], ""
        elif s.heading == 2:
            section = s.text[:110]
        path = " > ".join(x for x in (title, part, section) if x)
        current = chunks[-1] if chunks else None
        full = current is not None and (
            current.size >= TARGET_CHUNK or current.size + len(s.text) > MAX_CHUNK
        )
        # Um título só quebra o trecho se ele já tem conteúdo: evita trechos que são só títulos.
        new_section = s.heading > 0 and current is not None and any(x.heading == 0 for x in current.segments)
        if current is None or full or new_section:
            current = ChunkDraft(path)
            chunks.append(current)
        elif all(x.heading for x in current.segments):
            current.section = path
        current.segments.append(s)
    return chunks

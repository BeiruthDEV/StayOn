import io
import shutil
import zipfile

import docx
import pytest
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from editalcheck.ingest.deadlines import find_deadlines, parse_date
from editalcheck.ingest.extract import (
    PageText,
    UnsupportedFile,
    clean_text,
    extract,
    locate_on_page,
    read_pdf,
)
from editalcheck.ingest.segment import MAX_CHUNK, MAX_SEGMENT, build_chunks, segment_document

from .conftest import EDITAL_V1, make_pdf


def segments():
    return segment_document(read_pdf(make_pdf(EDITAL_V1)))


def test_pdf_keeps_page_numbers():
    (f,) = extract(make_pdf(EDITAL_V1), "edital.pdf")
    assert [p.number for p in f.pages] == [1, 2, 3, 4]
    assert "50% (cinquenta por cento)" in f.pages[1].text


def test_format_comes_from_the_content_not_the_name():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("../../fora/edital.pdf", make_pdf(EDITAL_V1))
        z.writestr("leia-me.txt", "nada")
    (f,) = extract(buf.getvalue(), "edital.pdf")
    assert f.filename == "edital.pdf" and len(f.pages) == 4


def test_docx_is_marked_as_not_paginated():
    d = docx.Document()
    d.add_paragraph("9.1. Atestado de capacidade técnica.")
    d.add_table(1, 2).rows[0].cells[0].text = "Notebook"
    buf = io.BytesIO()
    d.save(buf)
    (f,) = extract(buf.getvalue(), "tr.docx")
    assert not f.paginated and "Notebook |" in f.pages[0].text


@pytest.mark.parametrize("data", [b"", b"MZ\x90", b"PK\x03\x04quebrado", b"%PDF-1.4 quebrado"])
def test_unreadable_files_are_reported(data):
    with pytest.raises(UnsupportedFile):
        extract(data, "x")


def scanned_pdf() -> bytes:
    image = Image.new("RGB", (1240, 500), "white")
    font = ImageFont.load_default(size=40)
    ImageDraw.Draw(image).text((60, 200), "Atestado de capacidade tecnica exigido", fill="black", font=font)
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(595, 240))
    c.drawImage(ImageReader(image), 0, 0, 595, 240)
    c.save()
    return buf.getvalue()


@pytest.mark.skipif(not shutil.which("tesseract"), reason="Tesseract não instalado")
def test_scanned_page_goes_through_ocr():
    (page,) = read_pdf(scanned_pdf())
    assert page.method == "ocr" and "capacidade" in page.text.lower()


def test_scanned_page_without_ocr_is_marked_as_empty(monkeypatch):
    monkeypatch.setattr("editalcheck.ingest.extract.ocr_available", lambda: False)
    (page,) = read_pdf(scanned_pdf())
    assert page.method == "empty"


def test_clean_text_joins_hyphenated_words_and_drops_invisible_characters():
    assert clean_text("habili\ufffe\ntação\u200b  técnica\r\n") == "habilitação técnica"


def test_segment_offsets_point_to_the_original_text():
    pages = read_pdf(make_pdf(EDITAL_V1))
    for s in segment_document(pages):
        original = pages[s.page - 1].text[s.start : s.end]
        assert " ".join(original.split()) == s.text


def test_repeated_header_is_not_a_segment():
    assert not any("PREFEITURA MUNICIPAL DE EXEMPLO" in s.text for s in segments())


def test_clause_broken_in_two_lines_is_one_segment():
    (s,) = [s for s in segments() if s.text.startswith("3.4.")]
    assert s.text.endswith("do quantitativo licitado.")


def test_chunks_carry_the_section_path():
    chunk = next(c for c in build_chunks(segments(), "Edital") if "prazo de entrega" in c.text)
    assert chunk.section == "Edital > ANEXO I - TERMO DE REFERÊNCIA > 1. DA ENTREGA"


def test_chunks_cover_every_segment_once_and_respect_the_limit():
    text = "\n".join(
        f"{i}.1. " + "Cláusula com texto de tamanho razoável para teste. " * 6 for i in range(1, 40)
    )
    found = segment_document([PageText(1, text), PageText(2, "palavra " * 600)])
    chunks = build_chunks(found)
    assert [s for c in chunks for s in c.segments] == found
    assert all(len(s.text) <= MAX_SEGMENT for s in found)
    assert all(c.size <= MAX_CHUNK + 1 for c in chunks)


def test_deadlines_cite_the_segment_they_came_from():
    found = {d.kind: d for d in find_deadlines(segments())}
    assert found["sessao_publica"].due_at.isoformat() == "2026-03-15T09:00:00-03:00"
    assert found["impugnacao"].value == "3 (três) dias úteis"
    assert found["entrega"].value == "30 (trinta) dias corridos"
    assert found["entrega"].segment.page == 3


def test_parse_date_accepts_long_form_and_refuses_impossible_dates():
    assert parse_date("dia 1º de março de 2026, às 14h30").strftime("%d/%m/%Y %H:%M") == "01/03/2026 14:30"
    assert parse_date("31/02/2026") is None


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("04/12/2026 às 10h00min.", "10:00"),
        ("04/12/2026 às 09:30h", "09:30"),
        ("04/12/2026 – 08:55 h", "08:55"),
        ("04/12/2026, às 9 horas", "09:00"),
        ("04/12/2026 com 10 habilitados", "00:00"),
    ],
)
def test_time_formats_found_in_real_notices(text, expected):
    assert parse_date(text).strftime("%H:%M") == expected


def test_highlight_finds_the_quote_on_the_page():
    data = make_pdf(EDITAL_V1)
    text = read_pdf(data)[1].text
    start = text.index("3.4.")
    rects = locate_on_page(data, 2, text, start, len(text))
    assert len(rects) >= 2 and all(0 <= v <= 1 for r in rects for v in r)


def test_highlight_picks_the_right_occurrence():
    page = "Prazo de 30 dias para entrega.\nOutra linha qualquer aqui.\nPrazo de 30 dias para entrega."
    data = make_pdf([page])
    text = read_pdf(data)[0].text
    last = text.rindex("Prazo")
    (first,) = locate_on_page(data, 1, text, 0, 30)
    (second,) = locate_on_page(data, 1, text, last, len(text))
    assert second[1] > first[1]


SUBJECTS = ["entrega", "pagamento", "garantia", "multa", "vigência", "recurso"]


def test_long_running_header_is_dropped_whole():
    header = [f"Linha fixa {c} do cabeçalho" for c in "ABCDEFG"]
    clauses = [f"{n}.1. Cláusula sobre {subject}." for n, subject in enumerate(SUBJECTS, 1)]
    pages = [PageText(n, "\n".join([*header, c])) for n, c in enumerate(clauses, 1)]
    assert [s.text for s in segment_document(pages)] == clauses


def test_certificate_validity_is_not_a_submission_deadline():
    pages = [PageText(1, "9.1. Os documentos de habilitação deverão estar no prazo de validade de 90 dias.")]
    assert "envio_habilitacao" not in {d.kind for d in find_deadlines(segment_document(pages))}

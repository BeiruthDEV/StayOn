import pytest

from editalcheck.ingest.extract import PageText, read_pdf
from editalcheck.ingest.segment import segment_document
from editalcheck.versions.diff import classify, diff_segments, word_diff

from .conftest import EDITAL_V1, EDITAL_V2, make_pdf


def located(pages, doc="a"):
    return [(doc, s) for s in segment_document(read_pdf(make_pdf(pages)))]


def lines(text, doc="a"):
    return [(doc, s) for s in segment_document([PageText(1, text)])]


def test_same_content_has_no_changes():
    r = diff_segments(located(EDITAL_V1), located(EDITAL_V1, "b"))
    assert r.changes == [] and r.unchanged > 10


def test_finds_what_changed_and_says_why_it_matters():
    r = diff_segments(located(EDITAL_V1), located(EDITAL_V2, "b"))
    changed = {c.after.text[:4]: c for c in r.changes if c.kind == "changed"}
    assert set(changed) == {"2.1.", "3.4."}
    assert changed["2.1."].tags == ["prazo"]
    assert changed["3.4."].tags == ["valor", "habilitacao"]
    (added,) = [c for c in r.changes if c.kind == "added"]
    assert "almoxarifado" in added.after.text and added.before is None


def test_renumbered_clause_is_not_a_change():
    after = [EDITAL_V1[0], EDITAL_V1[1].replace("3.4.", "3.5."), *EDITAL_V1[2:]]
    r = diff_segments(located(EDITAL_V1), located(after, "b"))
    assert r.changes == [] and r.renumbered == 1


def test_moved_clause_is_not_removed_and_added():
    lines = EDITAL_V1[1].split("\n")
    lines[2], lines[4] = lines[4], lines[2]
    r = diff_segments(located(EDITAL_V1), located([EDITAL_V1[0], "\n".join(lines), *EDITAL_V1[2:]], "b"))
    assert [c for c in r.changes if c.kind != "changed"] == []


def test_wording_change_has_no_number_tag():
    assert classify("5.1. Entregar na sede", "5.1. Entregar no almoxarifado") == ["redacao"]


def test_word_diff_rebuilds_both_sides():
    before, after = "prazo de 30 dias corridos", "prazo de 45 dias úteis corridos"
    ops = word_diff(before, after)
    assert "".join(o["text"] for o in ops if o["op"] != "added") == before
    assert "".join(o["text"] for o in ops if o["op"] != "removed") == after


def test_space_after_the_clause_number_is_not_a_change():
    before = "7.16. Não poderá desistir do lance registrado em primeiro lugar.\n7.17. Apresentar certidão."
    after = before.replace("7.16. ", "7.16.").replace("7.17. ", "7.17.")
    assert diff_segments(lines(before), lines(after, "b")).changes == []


@pytest.mark.parametrize(
    ("before", "after", "tag"),
    [
        ("10 dias para entrega.", "15 dias para entrega.", "prazo"),
        ("10 Notebooks de 14 polegadas.", "15 Notebooks de 14 polegadas.", "quantidade"),
        ("1.956 Unidades de toner.", "2.100 Unidades de toner.", "quantidade"),
        ("7.16. 10 dias para entrega.", "7.16. 15 dias para entrega.", "prazo"),
    ],
)
def test_a_value_at_the_start_is_not_taken_for_a_clause_number(before, after, tag):
    r = diff_segments(lines(before), lines(after, "b"))
    assert [(c.kind, c.tags) for c in r.changes] == [("changed", [tag])]


@pytest.mark.parametrize("before", ["7.16 Não poderá", "9 DA HABILITAÇÃO", "3.2. O contrato", "a) Certidão"])
def test_renumbering_styles(before):
    after = before.replace("7.16", "7.17").replace("9 DA", "10 DA").replace("3.2", "3.3").replace("a)", "b)")
    r = diff_segments(lines(before), lines(after, "b"))
    assert r.changes == [] and r.renumbered == 1


def test_sentence_cut_by_a_page_break_is_not_a_change():
    whole = [PageText(1, "4.1. Busca por imagem em formatos abertos, com similaridade configurável.")]
    cut = [
        PageText(1, "4.1. Busca por imagem em"),
        PageText(2, "formatos abertos, com similaridade configurável."),
    ]
    r = diff_segments([("a", s) for s in segment_document(whole)], [("b", s) for s in segment_document(cut)])
    assert r.changes == [] and r.unchanged == 1

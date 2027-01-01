import pytest

from editalcheck.ingest.classify import classify, rectification, role_of
from editalcheck.models import Document, Page


# Títulos reais encontrados no PNCP.
@pytest.mark.parametrize(
    ("title", "kind", "role"),
    [
        ("EDITAL_PREG_O_ELETR_NICO_29.2026__-_Retificado.pdf", "Edital", "edital"),
        ("01__EDITAL_PE_08_2026_SEMED", "Edital", "edital"),
        ("Edital-Sistema-Educacao-2026-REPUBLICACAO-_a...", "Edital", "edital"),
        ("PE_149_-_Software_SMS_RETIFICADO.pdf", "Edital", "edital"),
        ("TR_REPUBLICA__O.pdf", "Termo de Referência", "referencia"),
        ("SEI_1239080_Termo_de_Referencia.pdf", "Edital", "referencia"),
        ("Termo_Retificacao_PE_026_2026ok.pdf", "Edital", "retificacao"),
        ("AVISO DE RETIFICACAO", "Outros Documentos", "retificacao"),
        ("ADENDO_RETIFICADOR", "Outros Documentos", "retificacao"),
        ("CERTIDAO AVISO DE RETIFICACAO - JORNAL DOE", "Outros Documentos", "auxiliar"),
        ("Ata_Final_154606_311226.zip", "Outros Documentos", "auxiliar"),
        ("Minuta da Ata de Registro de Preços", "Outros Documentos", "anexo"),
        ("IMPUGNA__O_-_C_MARA_MUNICIPAL", "Outros Documentos", "auxiliar"),
        ("Termo_de_Homologa__o.pdf", "Outros Documentos", "auxiliar"),
        ("ETP_REPUBLICA__O.pdf", "Estudo Técnico Preliminar", "auxiliar"),
        ("Publicacao_de_edital_Retificado__DOEMG.pdf", "Outros Documentos", "auxiliar"),
        ("Anexo_II_-_Prova_de_conceito.pdf", "Edital", "anexo"),
    ],
)
def test_role_from_real_titles(title, kind, role):
    assert role_of(title, kind) == role


@pytest.mark.parametrize(
    ("title", "level"),
    [
        ("EDITAL", 0),
        ("Edital  Retificado I", 1),
        ("Edital Retificado II  PE 0592026  Locacao de Sistemas", 2),
        ("EDITAL_RETIFICADO_02.pdf", 2),
        ("EDITAL_PE_008-2026_-_2__RETIFICA__O.pdf", 2),
        ("EDITAL_PE_10_2026_RETIFICADO__SOFTWARE_assinado", 1),
        ("EDITAL_RETIFICADO_-_PE_11.2026", 1),
        ("EDITAL_RETIFICADO_0702026__PROCESSO_1052026", 1),
    ],
)
def test_rectification_number(title, level):
    assert rectification(title) == level


def document(ordinal, title, clauses, kind="Edital"):
    text = "\n".join(
        f"{i}.1. Cláusula de teste com texto suficiente, número {c}." for i, c in enumerate(clauses, 1)
    )
    d = Document(ordinal=ordinal, title=title, kind=kind)
    d.pages = [Page(number=1, text=text, method="text")]
    return d


def test_rectified_notice_replaces_the_original_even_when_listed_first():
    new, old = document(0, "Edital Retificado", range(10)), document(1, "Edital", [*range(9), 99])
    (warning,) = classify([new, old])
    assert (old.status, old.superseded_by, new.status) == ("superseded", new.id, "active")
    assert "Edital foi substituído por Edital Retificado" in warning


def test_chain_points_to_the_latest():
    docs = [
        document(i, t, [*range(9), i + 50])
        for i, t in enumerate(["Edital", "Edital Retificado I", "Edital Retificado II"])
    ]
    classify(docs)
    assert [d.status for d in docs] == ["superseded", "superseded", "active"]
    assert docs[0].superseded_by == docs[2].id


def test_separate_lots_are_not_versions_of_each_other():
    docs = [document(0, "Edital lote 1", range(10)), document(1, "Edital lote 2", range(20, 30))]
    assert classify(docs) == [] and all(d.status == "active" for d in docs)


def test_short_errata_does_not_replace_the_notice():
    notice, errata = document(0, "Edital", range(30)), document(1, "Termo de Retificação", [1, 99])
    (warning,) = classify([notice, errata])
    assert notice.status == errata.status == "active" and "prevalece" in warning


def test_identical_copies_are_dropped_without_a_warning():
    docs = [document(0, "Edital", range(10)), document(1, "Edital Assinado", range(10))]
    assert classify(docs) == [] and docs[0].status == "superseded"


def test_everything_is_read_when_no_name_is_recognized():
    docs = [document(0, "Aviso", range(5), "Outros Documentos")]
    classify(docs)
    assert docs[0].status == "active"

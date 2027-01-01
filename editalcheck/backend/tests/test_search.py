import pytest

from editalcheck.config import get_settings
from editalcheck.retrieval.search import Searcher, StaleIndex, Strategy, fuse

pytestmark = pytest.mark.db
QUESTION = "atestado de capacidade técnica com quantitativo mínimo"


class KeywordReranker:
    """Dá nota alta só ao trecho com a palavra escolhida."""

    name = "teste"

    def __init__(self, word):
        self.word = word

    def score(self, query, texts):
        return [float(self.word in t) for t in texts]


@pytest.mark.parametrize("strategy", list(Strategy))
def test_every_strategy_finds_the_clause_with_its_page(db, notice, strategy):
    hits = Searcher(db).search(notice.versions[0].id, QUESTION, strategy, k=3)
    assert "50% (cinquenta por cento)" in hits[0].text
    assert hits[0].page_start == 2


def test_text_search_understands_portuguese_inflection(db, notice):
    (hit, *_) = Searcher(db).search(notice.versions[0].id, "entregas", Strategy.TEXT)
    assert "prazo de entrega" in hit.text


def test_text_search_without_matches_returns_nothing(db, notice):
    assert Searcher(db).search(notice.versions[0].id, "helicóptero", Strategy.TEXT) == []


def test_query_syntax_is_treated_as_plain_text(db, notice):
    assert Searcher(db).search(notice.versions[0].id, "atestado' | !(& :*", Strategy.TEXT)


def test_results_never_leave_the_version(db, notice, llm):
    from editalcheck.ingest.importer import SourceFile, store_version
    from editalcheck.models import Notice

    from .conftest import EDITAL_V2, make_pdf

    other = Notice(subject="Outro")
    store_version(db, other, [SourceFile(make_pdf(EDITAL_V2), "e.pdf", "Outro")])
    hits = Searcher(db).search(notice.versions[0].id, QUESTION, Strategy.HYBRID, k=20)
    assert {h.document_title for h in hits} == {"Edital"}


def test_reranker_has_the_last_word(db, notice):
    searcher = Searcher(db, reranker=lambda: KeywordReranker("multa"))
    version = notice.versions[0].id
    assert "multa" in searcher.search(version, QUESTION, Strategy.HYBRID)[0].text
    assert "multa" not in searcher.search(version, QUESTION, Strategy.HYBRID_RRF)[0].text


def test_index_built_with_another_model_is_refused(db, notice, monkeypatch):
    monkeypatch.setattr(get_settings(), "embed_model", "outro-modelo")
    with pytest.raises(StaleIndex, match="reindexar"):
        Searcher(db).search(notice.versions[0].id, QUESTION, Strategy.VECTOR)


def test_rrf_rewards_agreement_between_rankings():
    ranked, signals = fuse({"text": [(1, 9.0), (2, 8.0)], "vector": [(2, 0.9), (3, 0.8)]})
    assert [i for i, _ in ranked] == [2, 1, 3]
    assert signals[2] == {"text_rank": 2, "text_score": 8.0, "vector_rank": 1, "vector_score": 0.9}

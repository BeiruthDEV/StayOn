import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[2]))

from benchmark.metrics import bootstrap, covers, first_hit_rank, matches, mean, percentile, ratio  # noqa: E402


def test_half_of_the_evidence_is_enough_and_less_is_not():
    gold = ("doc", 3, 100, 200)
    assert covers([("doc", 3, 0, 150)], gold)
    assert not covers([("doc", 3, 0, 149)], gold)
    assert covers([("doc", 3, 100, 130), ("doc", 3, 130, 150)], gold)


def test_same_position_on_another_page_or_document_does_not_count():
    gold = ("doc", 3, 100, 200)
    assert not covers([("doc", 4, 100, 200), ("outro", 3, 100, 200)], gold)


def test_rank_is_the_first_chunk_with_any_accepted_evidence():
    ranked = [[("d", 1, 0, 10)], [("d", 2, 0, 10)], [("d", 3, 0, 10)]]
    assert first_hit_rank(ranked, [("d", 3, 0, 10), ("d", 2, 0, 10)]) == 2
    assert first_hit_rank(ranked, [("d", 9, 0, 10)]) is None


@pytest.mark.parametrize(
    ("answer", "expected", "ok"),
    [
        ("O prazo é de 30 (trinta) dias úteis.", [["30"], ["dias úteis"]], True),
        ("O prazo é de 30 dias corridos.", [["30"], ["dias úteis"]], False),
        ("São 130 dias.", [["30"]], False),
        ("Multa de 0,5% ao dia.", [["5%"]], False),
        ("R$ 1.500,00", [["1500"]], True),
        ("HABILITAÇÃO jurídica", [["habilitacao"]], True),
        ("Sim, é exigida.", [["sim", "exige"]], True),
    ],
)
def test_answer_matching(answer, expected, ok):
    assert matches(answer, expected) is ok


def test_all_right_does_not_mean_certainty():
    e = bootstrap([{"notice": f"e{i}", "hit": 1} for i in range(20)], mean("hit"))
    assert (e.value, e.high) == (1, 1) and round(e.low, 3) == 0.832
    e = bootstrap([{"notice": f"e{i}", "hit": 0} for i in range(30)], mean("hit"))
    assert (e.value, e.low) == (0, 0) and round(e.high, 3) == 0.116


def test_bootstrap_resamples_whole_notices():
    # Dois editais, um todo certo e outro todo errado: o intervalo tem de ir de 0 a 1.
    rows = [{"notice": n, "hit": n == "a"} for n in "ab" for _ in range(50)]
    e = bootstrap(rows, mean("hit"))
    assert (e.value, e.low, e.high, e.n) == (0.5, 0.0, 1.0, 100)


def test_ratio_weights_by_citation_and_ignores_answers_without_any():
    rows = [{"good": 1, "all": 3}, {"good": 1, "all": 1}, {"good": 0, "all": 0}]
    assert ratio("good", "all")(rows) == 0.5
    assert math.isnan(ratio("good", "all")([{"good": 0, "all": 0}]))


def test_percentile_interpolates():
    assert percentile([1, 2, 3, 4], 0.5) == 2.5
    assert percentile([5], 0.95) == 5

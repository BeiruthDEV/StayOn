"""Métricas do benchmark. Só contas, sem banco nem modelo, para poderem ser testadas à mão."""

import math
import random
import re
import unicodedata
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from itertools import groupby

Span = tuple[str, int, int, int]  # documento, página, início, fim

# Um trecho cobre a evidência quando contém pelo menos metade dela: cláusulas podem ser cortadas.
MIN_COVERAGE = 0.5


def covers(found: Sequence[Span], gold: Span) -> bool:
    doc, page, start, end = gold
    overlap = sum(max(0, min(e, end) - max(s, start)) for d, p, s, e in found if (d, p) == (doc, page))
    return overlap >= MIN_COVERAGE * (end - start)


def first_hit_rank(ranked: Sequence[Sequence[Span]], gold: Sequence[Span]) -> int | None:
    """Posição do primeiro trecho que cobre qualquer uma das evidências aceitas."""
    return next((i for i, spans in enumerate(ranked, 1) if any(covers(spans, g) for g in gold)), None)


def normalize(text: str) -> str:
    plain = unicodedata.normalize("NFKD", text.lower())
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    # Milhar com ponto e sem ponto são o mesmo número, e ",00" não muda o valor.
    plain = re.sub(r"(?<=\d)\.(?=\d{3}(?:\D|$))", "", plain)
    plain = re.sub(r",00(?=\D|$)", "", plain)
    return re.sub(r"\s+", " ", plain)


def matches(answer: str, expected: Sequence[Sequence[str]]) -> bool:
    """`expected` é um E de OUs: [["30", "trinta"], ["dias úteis"]]. Número só casa inteiro."""
    text = normalize(answer)

    def present(option: str) -> bool:
        o = re.escape(normalize(option))
        left = r"(?<![\d.,])" if option[0].isdigit() else ""
        right = r"(?![\d]|[.,]\d)" if option[-1].isdigit() else ""
        return re.search(left + o + right, text) is not None

    return all(any(present(o) for o in options) for options in expected)


@dataclass(frozen=True)
class Estimate:
    value: float
    low: float
    high: float
    n: int

    def as_dict(self) -> dict:
        return {"value": self.value, "low": self.low, "high": self.high, "n": self.n}


def bootstrap(
    rows: Sequence[dict],
    statistic: Callable[[Sequence[dict]], float],
    cluster: str = "notice",
    rounds: int = 4000,
    seed: int = 7,
    proportion: bool = True,
) -> Estimate:
    """Intervalo de 95% reamostrando editais inteiros.

    Perguntas do mesmo edital erram e acertam juntas. Reamostrar pergunta a pergunta daria um intervalo
    estreito demais. Se todos os casos dão igual (0% ou 100%), reamostrar não muda nada e o intervalo sairia
    com largura zero. Nesse caso vale o intervalo exato de Clopper-Pearson.
    """
    if not rows:
        return Estimate(math.nan, math.nan, math.nan, 0)
    ordered = sorted(rows, key=lambda r: r[cluster])
    groups = [list(g) for _, g in groupby(ordered, key=lambda r: r[cluster])]
    rng = random.Random(seed)
    samples = []
    for _ in range(rounds):
        sample = [r for g in rng.choices(groups, k=len(groups)) for r in g]
        value = statistic(sample)
        if not math.isnan(value):
            samples.append(value)
    samples.sort()
    low, high = samples[int(0.025 * len(samples))], samples[min(len(samples) - 1, int(0.975 * len(samples)))]
    value = statistic(rows)
    if proportion and low == high == value and value in (0, 1):
        margin = 1 - 0.025 ** (1 / len(rows))
        low, high = max(0.0, value - margin), min(1.0, value + margin)
    return Estimate(value, low, high, len(rows))


def mean(key: str) -> Callable[[Sequence[dict]], float]:
    def statistic(rows: Sequence[dict]) -> float:
        values = [float(r[key]) for r in rows if r.get(key) is not None]
        return sum(values) / len(values) if values else math.nan

    return statistic


def ratio(numerator: str, denominator: str) -> Callable[[Sequence[dict]], float]:
    """Soma sobre soma: serve à precisão das citações, em que cada resposta cita um número diferente."""

    def statistic(rows: Sequence[dict]) -> float:
        total = sum(r[denominator] for r in rows)
        return sum(r[numerator] for r in rows) / total if total else math.nan

    return statistic


def percentile(values: Sequence[float], q: float) -> float:
    if not values:
        return math.nan
    ordered = sorted(values)
    at = q * (len(ordered) - 1)
    low = math.floor(at)
    high = min(low + 1, len(ordered) - 1)
    return ordered[low] + (ordered[high] - ordered[low]) * (at - low)

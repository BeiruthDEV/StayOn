"""Monta os trechos numerados do prompt e converte os números devolvidos em citações literais."""

import re
import uuid
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Page
from ..retrieval.search import Hit
from .guard import PLACEHOLDER, is_suspicious, neutralize


@dataclass
class Evidence:
    number: int
    document_id: uuid.UUID
    document_title: str
    paginated: bool
    page: int
    start: int
    end: int
    quote: str
    chunk_id: int
    suspicious: bool = False

    def citation(self) -> dict:
        return {
            "document_id": str(self.document_id),
            "document_title": self.document_title,
            "paginated": self.paginated,
            "page": self.page,
            "start": self.start,
            "end": self.end,
            "quote": self.quote,
        }


@dataclass
class EvidencePack:
    prompt: str
    items: dict[int, Evidence] = field(default_factory=dict)

    @property
    def suspicious(self) -> list[Evidence]:
        return [e for e in self.items.values() if e.suspicious]

    def resolve(self, numbers: list[int], limit: int = 3) -> list[Evidence]:
        """Ignora números inventados e segmentos omitidos pela defesa."""
        out: list[Evidence] = []
        for n in numbers:
            e = self.items.get(n)
            if e and not e.suspicious and e not in out:
                out.append(e)
        return out[:limit]


def build_pack(session: Session, hits: list[Hit], guard: bool = True) -> EvidencePack:
    wanted = {(h.document_id, s["page"]) for h in hits for s in h.segments}
    texts: dict[tuple[uuid.UUID, int], str] = {}
    if wanted:
        rows = session.execute(
            select(Page.document_id, Page.number, Page.text).where(
                Page.document_id.in_({d for d, _ in wanted}), Page.number.in_({p for _, p in wanted})
            )
        )
        texts = {(r.document_id, r.number): r.text for r in rows}

    pack, blocks, number = EvidencePack(""), [], 0
    for hit in hits:
        lines = []
        for s in hit.segments:
            number += 1
            quote = re.sub(r"\s+", " ", texts[(hit.document_id, s["page"])][s["start"] : s["end"]]).strip()
            suspicious = guard and is_suspicious(quote)
            pack.items[number] = Evidence(
                number,
                hit.document_id,
                hit.document_title,
                hit.paginated,
                s["page"],
                s["start"],
                s["end"],
                quote,
                hit.chunk_id,
                suspicious,
            )
            shown = PLACEHOLDER if suspicious else neutralize(quote) if guard else quote
            lines.append(f"[{number}] {shown}")
        blocks.append(f"## {neutralize(hit.section)}\n" + "\n".join(lines))
    pack.prompt = "\n\n".join(blocks)
    return pack


def numbers_in(text: str) -> set[str]:
    """Números normalizados: "1.000,00" e "1000" contam como o mesmo valor."""
    out = set()
    for raw in re.findall(r"\d[\d.,/]*\d|\d", text):
        value = re.sub(r"(?<=\d)\.(?=\d{3}(?:\D|$))", "", raw)
        out.add(re.sub(r",0+$", "", value).lstrip("0") or "0")
    return out


def missing_numbers(answer: str, question: str, cited: list[Evidence]) -> set[str]:
    supported = numbers_in(question) | {n for e in cited for n in numbers_in(e.quote)}
    return numbers_in(answer) - supported


def repair_support(answer: str, question: str, cited: list[Evidence], pack: EvidencePack) -> list[Evidence]:
    """Se um número da resposta está em outro segmento mostrado ao modelo, esse segmento entra na citação."""
    for n in sorted(missing_numbers(answer, question, cited)):
        source = next((e for e in pack.items.values() if not e.suspicious and n in numbers_in(e.quote)), None)
        if source and source not in cited:
            cited = [*cited, source]
    return cited


LINKING = set(
    [
        "para",
        "pelo",
        "pela",
        "pelos",
        "pelas",
        "como",
        "deve",
        "deverá",
        "deverão",
        "será",
        "serão",
        "quando",
        "sobre",
        "entre",
        "este",
        "esta",
        "esse",
        "essa",
        "seus",
        "suas",
        "cada",
        "caso",
        "mais",
        "pode",
        "podem",
    ]
)


def words_in(text: str) -> set[str]:
    """Começo das palavras com mais de 3 letras, para "comunicar" e "comunicação" contarem como a mesma."""
    return {w[:6] for w in re.findall(r"[a-zà-ÿ]{4,}", text.lower()) if w not in LINKING}


def coverage(title: str, quote: str) -> float:
    words = words_in(title)
    return len(words & words_in(quote)) / len(words) if words else 1.0


def supports(title: str, cited: list[Evidence]) -> bool:
    return not missing_numbers(title, "", cited) and coverage(title, " ".join(e.quote for e in cited)) >= 0.34


# Quanto outro trecho precisa cobrir a mais do título para tomar o lugar do que o modelo apontou.
CLEARLY_BETTER = 0.2


def realign(title: str, cited: list[Evidence], pack: EvidencePack) -> list[Evidence]:
    """Em listas longas o modelo erra a contagem e aponta o trecho vizinho. Procura, entre os que ele leu,
    o que sustenta a exigência. Devolve vazio se nenhum sustentar: sem trecho, não há exigência."""
    near = cited[0].number if cited else 0
    options = [e for e in pack.items.values() if not e.suspicious and supports(title, [e])]
    options.sort(key=lambda e: (-round(coverage(title, e.quote), 1), abs(e.number - near)))
    if not cited or not supports(title, cited):
        return options[:1]
    current = coverage(title, " ".join(e.quote for e in cited))
    if options and coverage(title, options[0].quote) >= current + CLEARLY_BETTER:
        return options[:1]
    # Segunda citação que não diz a exigência nem acrescenta nada só distrai quem revisa.
    for e in cited:
        rest = [x for x in cited if x is not e]
        adds = not supports(title, rest) or coverage(title, " ".join(x.quote for x in rest)) < current
        if rest and not adds and coverage(title, e.quote) < current - CLEARLY_BETTER:
            return rest
    return cited


def literal_title(quote: str, limit: int = 180) -> str:
    text = re.sub(
        r"^(?:\d{1,2}(?:\.\d{1,3})*[.)\-–]?|[a-z]{1,2}[.)]|[IVXL]{1,5}\s?[-–.)])\s*(?=\D)", "", quote
    ).rstrip(".;: ")
    return text if len(text) <= limit else text[: text.rfind(" ", 0, limit)].rstrip(",;: ") + "…"

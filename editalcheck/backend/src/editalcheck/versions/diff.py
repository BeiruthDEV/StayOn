"""Compara duas versões cláusula a cláusula, sem LLM: o resultado é sempre o mesmo e auditável."""

import re
from dataclasses import dataclass, field, replace
from difflib import SequenceMatcher

from rapidfuzz import fuzz

from ..ingest.segment import Segment

# Numeração de cláusula não conta como mudança, e "7.16. Não" é igual a "7.16.Não". Número solto no início
# ("10 dias", "15 Notebooks", "1.956 unidades") é conteúdo: na dúvida, a mudança aparece.
NUMBERING = re.compile(
    r"^(?:\d{1,2}(?:\.\d{1,2})*[.)\-–](?:\s+|(?=[^\W\d]))"
    r"|\d{1,2}(?:\.\d{1,2})+\s+(?=[A-ZÀ-Ý][a-zà-ÿ]|[AOEÀ]\s+[a-zà-ÿ])"
    r"|\d{1,2}(?:\.\d{1,2})*\s+(?=D[AOE]S?\s)"
    r"|[a-z]{1,2}(?:\)\s*|\.\s+)"
    r"|[IVXL]{1,5}\s?[-–.)]\s+)"
)
FACTS = {
    "prazo": re.compile(
        r"\b\d{1,2}[/.]\d{1,2}[/.]\d{4}\b|\b\d{1,2}[h:]\d{0,2}\b"
        r"|\b\d+\s*(?:\([^)]*\)\s*)?(?:dias?|horas?|minutos?|meses|m[êe]s|anos?)\b",
        re.I,
    ),
    "valor": re.compile(r"R\$\s*[\d.,]+|\b\d+(?:[.,]\d+)?\s*(?:\([^)]*\)\s*)?%", re.I),
    "quantidade": re.compile(r"\b\d[\d.,]*\b"),
}
QUALIFICATION = re.compile(
    r"habilita[çc]|atestado|certid[ãa]o|certifica(?:do|[çc][ãa]o)|qualifica[çc][ãa]o|balan[çc]o|capital social"
    r"|patrim[ôo]nio|garantia|declara[çc][ãa]o",
    re.I,
)
PAIR_THRESHOLD = 55


@dataclass
class Change:
    kind: str  # added | removed | changed
    before: Segment | None
    after: Segment | None
    before_document: str | None
    after_document: str | None
    tags: list[str] = field(default_factory=list)
    words: list[dict] = field(default_factory=list)


@dataclass
class DiffResult:
    changes: list[Change]
    unchanged: int
    renumbered: int


Located = tuple[str, Segment]  # (id do documento, segmento)


def _body(text: str) -> str:
    return re.sub(r"\s+", " ", NUMBERING.sub("", text)).strip().lower()


def _numbers(pattern: re.Pattern, text: str) -> list[str]:
    return sorted(re.sub(r"\s|\([^)]*\)", "", m.lower()) for m in pattern.findall(text))


def classify(before: str, after: str) -> list[str]:
    """Diz o que mudou de fato. "redacao" significa que nenhum número, data ou valor mudou."""
    before, after = _body(before), _body(after)
    tags = [
        name for name in ("prazo", "valor") if _numbers(FACTS[name], before) != _numbers(FACTS[name], after)
    ]
    if not tags and _numbers(FACTS["quantidade"], before) != _numbers(FACTS["quantidade"], after):
        tags.append("quantidade")
    if QUALIFICATION.search(before) or QUALIFICATION.search(after):
        tags.append("habilitacao")
    if before and after and not set(tags) & {"prazo", "valor", "quantidade"}:
        tags.append("redacao")
    return tags


def word_diff(before: str, after: str) -> list[dict]:
    a, b = re.findall(r"\s+|[^\s]+", before), re.findall(r"\s+|[^\s]+", after)
    out = []
    for op, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            out.append({"op": "equal", "text": "".join(a[i1:i2])})
            continue
        if i2 > i1:
            out.append({"op": "removed", "text": "".join(a[i1:i2])})
        if j2 > j1:
            out.append({"op": "added", "text": "".join(b[j1:j2])})
    return out


def _join_page_breaks(items: list[Located]) -> list[Located]:
    """Junta a frase cortada pela quebra de página. Sem isso, o texto que só andou de página vira mudança."""
    out: list[Located] = []
    last_page = 0
    for doc, s in items:
        previous = out[-1] if out else None
        if (
            previous
            and previous[0] == doc
            and s.page == last_page + 1
            and s.text[0].islower()
            and not NUMBERING.match(s.text)
            and not previous[1].text.endswith((".", ";", ":"))
        ):
            out[-1] = (doc, replace(previous[1], text=f"{previous[1].text} {s.text}"))
        else:
            out.append((doc, s))
        last_page = s.page
    return out


def diff_segments(before: list[Located], after: list[Located]) -> DiffResult:
    before, after = _join_page_breaks(before), _join_page_breaks(after)
    a, b = [_body(s.text) for _, s in before], [_body(s.text) for _, s in after]
    changes: list[Change] = []
    unchanged = renumbered = 0
    for op, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            for (_, x), (_, y) in zip(before[i1:i2], after[j1:j2], strict=True):
                unchanged += 1
                renumbered += re.sub(r"\s+", "", x.text) != re.sub(r"\s+", "", y.text)
            continue
        changes += _pair(before[i1:i2], after[j1:j2])
    return DiffResult(_drop_moved(changes), unchanged, renumbered)


def _pair(removed: list[Located], added: list[Located]) -> list[Change]:
    """Dentro de um bloco alterado, casa cada cláusula antiga com a nova mais parecida."""
    scores = [
        (fuzz.token_sort_ratio(_body(x.text), _body(y.text)), i, j)
        for i, (_, x) in enumerate(removed)
        for j, (_, y) in enumerate(added)
    ]
    pairs: dict[int, int] = {}
    for score, i, j in sorted(scores, key=lambda t: (-t[0], t[1], t[2])):
        if score < PAIR_THRESHOLD:
            break
        if i not in pairs and j not in pairs.values():
            pairs[i] = j
    out = []
    for i, (doc, x) in enumerate(removed):
        if i in pairs:
            new_doc, y = added[pairs[i]]
            out.append(
                Change("changed", x, y, doc, new_doc, classify(x.text, y.text), word_diff(x.text, y.text))
            )
        else:
            out.append(Change("removed", x, None, doc, None, classify(x.text, "")))
    matched = set(pairs.values())
    out += [
        Change("added", None, y, None, doc, classify("", y.text))
        for j, (doc, y) in enumerate(added)
        if j not in matched
    ]
    return out


def _drop_moved(changes: list[Change]) -> list[Change]:
    """Cláusula que só trocou de lugar apareceria como removida e incluída: as duas se anulam."""
    removed: dict[str, list[Change]] = {}
    for c in changes:
        if c.kind == "removed":
            removed.setdefault(_body(c.before.text), []).append(c)
    dropped: set[int] = set()
    for c in changes:
        if c.kind == "added" and (twins := removed.get(_body(c.after.text))):
            dropped |= {id(twins.pop()), id(c)}
    return [c for c in changes if id(c) not in dropped]

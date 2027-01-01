"""Decide quais arquivos da publicação valem como edital.

No PNCP, a mesma publicação mistura o edital com atas, pareceres e avisos, e o edital original costuma
continuar lá depois de retificado. Indexar tudo junto faria o sistema citar uma exigência já revogada.
"""

import re
import uuid
from datetime import UTC, datetime

from ..models import Document
from .extract import PageText
from .segment import segment_document

# Os nomes chegam com "_" no lugar de espaço e de letra acentuada: "RETIFICA__O", "PREG_O".
_START = r"^(?:\d+\W*)?"
EDITAL = re.compile(_START + r"(?:minuta d[eo] )?edital", re.I)
REFERENCE = re.compile(r"termo\W*d[eo]\W*refer|\btr\b|projeto b[áa_]sico", re.I)
ERRATA = re.compile(r"errata|adendo|(?:termo|aviso|comunicado|^\W*\d*\W*)\W*(?:d[eo]\W*)?retifica(?!d)", re.I)
OFFICIAL_COPY = re.compile(r"certid|jornal|di[áa_]rio|\bdo[eum]\b", re.I)
AUXILIARY = re.compile(
    _START
    + r"ata\b|ata (?:final|parcial|da sess)|homologa|adjudica|anula[cç_]|revoga|relat[óo_]rio|parecer|impugna"
    r"|esclareci|resposta|decis[ãa_]|despacho|\baviso|(?<!re)publica|portaria|\bdfd\b|formaliza[cç_]"
    r"|mapa de risco|estudo t|\betp\b|autoriza|pesquisa de pre|suspens|adiament|vencedor|recurso|contrarraz"
    r"|propostas? vencedora|ranking|julgamento",
    re.I,
)
AUXILIARY_KINDS = re.compile(
    r"estudo t[ée]cnico|formaliza[çc][ãa]o da demanda|mapa de riscos|ato que autoriza", re.I
)
RECTIFIED = re.compile(r"retifica|republica|\bret\b", re.I)
ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5}

# Fração de cláusulas em comum, sobre o total das duas, para dois arquivos serem versões do mesmo texto.
SAME_DOCUMENT = 0.5


def role_of(title: str, kind: str | None) -> str:
    """edital | referencia | anexo | retificacao | auxiliar"""
    name = re.sub(r"[_\s]+", " ", title).strip()
    if EDITAL.match(name):
        return "edital"
    if OFFICIAL_COPY.search(name):
        return "auxiliar"
    if ERRATA.search(name):
        return "retificacao"
    if AUXILIARY.search(name) or (kind and AUXILIARY_KINDS.search(kind)):
        return "auxiliar"
    if REFERENCE.search(name) or (kind and REFERENCE.search(kind)):
        return "referencia"
    if kind and kind.lower() == "edital" and not re.search(r"anexo", name, re.I):
        return "edital"
    return "anexo"


def rectification(title: str) -> int:
    """0 para o original, 1 para "retificado", 2 para "retificado II", "2ª retificação" e assim por diante."""
    name = re.sub(r"[_\s]+", " ", title)
    found = RECTIFIED.search(name)
    if not found:
        return 0
    after = re.match(r"\w*[ \-]{0,3}(?:n\W*)?(0?[1-9]|I{1,3}|IV|V)\b(?![./]\d)", name[found.start() :])
    before = re.search(r"(?<!\d)([1-9])\W{0,3}$", name[: found.start()])
    number = after[1] if after else before[1] if before else "1"
    return ROMAN.get(number) or int(number)


def _clauses(document: Document) -> set[str]:
    segments = segment_document([PageText(p.number, p.text, p.method) for p in document.pages])
    return {re.sub(r"\W+", "", s.text.lower()) for s in segments if len(s.text) > 40}


def classify(documents: list[Document]) -> list[str]:
    """Preenche papel e situação de cada documento e devolve os avisos para quem revisa."""
    for d in documents:
        d.id = d.id or uuid.uuid4()
        d.role, d.superseded_by = role_of(d.title, d.kind), None
    if all(d.role == "auxiliar" for d in documents):
        # Nenhum nome reconhecível: melhor ler tudo do que não ler nada.
        for d in documents:
            d.role = "anexo"
    for d in documents:
        d.status = "auxiliary" if d.role == "auxiliar" else "active"

    warnings = []
    oldest = datetime.min.replace(tzinfo=UTC)
    for role in ("edital", "referencia", "anexo"):
        group = [d for d in documents if d.role == role]
        group.sort(key=lambda d: (rectification(d.title), d.published_at or oldest, d.ordinal))
        clauses = {d.id: _clauses(d) for d in group}
        for i, old in enumerate(group):
            for new in reversed(group[i + 1 :]):
                a, b = clauses[old.id], clauses[new.id]
                if a and b and len(a & b) / len(a | b) >= SAME_DOCUMENT:
                    old.status, old.superseded_by = "superseded", new.id
                    if a != b:
                        warnings.append(
                            f"{old.title} foi substituído por {new.title} e não entra nas buscas. "
                            "Compare os dois na aba Versões."
                        )
                    break
    for d in documents:
        if d.role == "retificacao":
            warnings.append(
                f"Há uma retificação em arquivo separado: {d.title}. Ela prevalece sobre o edital."
            )
    return warnings

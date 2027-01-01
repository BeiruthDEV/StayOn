"""Prazos extraídos por regras, sem LLM: cada um aponta o segmento de onde saiu."""

import re
from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from .segment import Segment

# O PNCP publica os horários sem fuso, na hora de Brasília.
BRASILIA = ZoneInfo("America/Sao_Paulo")

MONTHS = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
]
DATE = r"\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{1,2}º?\s+de\s+(?:" + "|".join(MONTHS) + r")\s+de\s+\d{4}"
DURATION = (
    r"\d{1,4}\s*(?:\([^)]{2,40}\)\s*)?(?:dias?(?:\s+(?:[úu]te(?:is|l)|corridos?))?|horas?|minutos?|m[eê]s(?:es)?|anos?)"
    r"(?:\s+(?:[úu]te(?:is|l)|corridos?|consecutivos?))?"
)
# "14h30", "10h00min", "09:30h", "9 horas". O \b final evita ler "10 habilitados" como 10 h.
TIME = re.compile(
    r"\b([01]?\d|2[0-3])\s*(?:hs?|:|horas?)\s*([0-5]\d)?(?:\s*(?:hs?|horas?|min|minutos))?\b", re.I
)

KINDS: list[tuple[str, str, str]] = [
    (
        "sessao_publica",
        r"(?:data|abertura|in[íi]cio)[^.;]{0,40}sess[ãa]o|sess[ãa]o p[úu]blica[^.;]{0,60}(?:dia|data|[àa]s)",
        DATE,
    ),
    (
        "envio_propostas",
        r"(?:fim|t[ée]rmino|encerramento|limite|final)[^.;]{0,40}(?:recebimento|envio|acolhimento|apresenta[çc][ãa]o)"
        r"[^.;]{0,30}propostas?|recebimento (?:das|de) propostas?[^.;]{0,60}at[ée]",
        DATE,
    ),
    ("impugnacao", r"impugna(?:r|[çc][ãa]o|[çc][õo]es)", DURATION + "|" + DATE),
    ("esclarecimento", r"(?:pedidos? de )?esclarecimentos?", DURATION + "|" + DATE),
    (
        "proposta_ajustada",
        r"(?:proposta (?:adequada|ajustada|readequada|reformulada|final)|adequada ao [úu]ltimo lance)",
        DURATION,
    ),
    (
        "envio_habilitacao",
        # Validade de certidão também é "prazo" e não interessa aqui.
        r"documentos?[^.;]{0,40}habilita[çc][ãa]o[^.;]{0,160}prazo(?! de validade)"
        r"|prazo(?! de validade)[^.;]{0,80}documentos?[^.;]{0,30}habilita[çc][ãa]o",
        DURATION,
    ),
    ("recurso", r"raz[õo]es (?:do|de) recurso|raz[õo]es recursais|recurso[^.;]{0,40}prazo", DURATION),
    ("validade_proposta", r"validade da(?:s)? propostas?|propostas?[^.;]{0,30}validade", DURATION),
    (
        "assinatura",
        r"assin(?:ar|atura)[^.;]{0,40}(?:contrato|ata|termo)|convoca[çc][ãa]o[^.;]{0,60}assin",
        DURATION,
    ),
    (
        "entrega",
        r"prazo (?:m[áa]ximo )?(?:de|para|da) (?:a )?(?:entrega|execu[çc][ãa]o|implanta[çc][ãa]o|instala[çc][ãa]o)"
        r"|entrega (?:dos|do|das|da) [^.;]{0,60}prazo",
        DURATION,
    ),
    (
        "pagamento",
        r"pagamento (?:ser[áa]|dever[áa])[^.;]{0,80}(?:prazo|at[ée])|prazo (?:de|para) (?:o )?pagamento",
        DURATION,
    ),
    (
        "vigencia",
        r"vig[êe]ncia (?:do|da|de) (?:contrato|contrata[çc][ãa]o|ata)|prazo de vig[êe]ncia",
        DURATION,
    ),
]
_COMPILED = [
    (kind, re.compile(context, re.I), re.compile(r"\b(?:" + value + r")", re.I))
    for kind, context, value in KINDS
]
# Mais que isto costuma ser a mesma regra repetida na minuta do contrato e nos anexos.
MAX_PER_KIND = 3
# Distância máxima entre a expressão que dá o contexto e o prazo.
WINDOW = 220


@dataclass
class DeadlineDraft:
    kind: str
    value: str
    due_at: datetime | None
    segment: Segment


def parse_date(text: str) -> datetime | None:
    if m := re.search(r"(\d{1,2})[/.](\d{1,2})[/.](\d{4})", text):
        day, month, year = int(m[1]), int(m[2]), int(m[3])
    elif m := re.search(r"(\d{1,2})º?\s+de\s+(\w+)\s+de\s+(\d{4})", text, re.I):
        if m[2].lower() not in MONTHS:
            return None
        day, month, year = int(m[1]), MONTHS.index(m[2].lower()) + 1, int(m[3])
    else:
        return None
    hour = minute = 0
    if t := TIME.search(text[m.end() : m.end() + 40]):
        hour, minute = int(t[1]), int(t[2] or 0)
    try:
        return datetime(year, month, day, hour, minute, tzinfo=BRASILIA)
    except ValueError:
        return None


def find_deadlines(segments: list[Segment]) -> list[DeadlineDraft]:
    found: dict[str, list[DeadlineDraft]] = {}
    for s in segments:
        for kind, context, value in _COMPILED:
            c = context.search(s.text)
            if not c:
                continue
            # Procura depois do contexto e, se não achar, logo antes ("até 3 dias úteis antes da...").
            after = value.search(s.text, c.start(), min(len(s.text), c.end() + WINDOW))
            m = after or value.search(s.text, max(0, c.start() - WINDOW), c.start())
            if not m:
                continue
            quoted = re.sub(r"\s+", " ", m[0]).strip()
            due_at = parse_date(s.text[m.start() :])
            if due_at and (due_at.hour or due_at.minute):
                quoted = due_at.strftime("%d/%m/%Y %H:%M")
            items = found.setdefault(kind, [])
            if len(items) < MAX_PER_KIND and all(_canonical(i.value) != _canonical(quoted) for i in items):
                items.append(DeadlineDraft(kind, quoted, due_at, s))
    return [d for items in found.values() for d in items]


def _canonical(value: str) -> str:
    return re.sub(r"\s|\([^)]*\)", "", value.lower())

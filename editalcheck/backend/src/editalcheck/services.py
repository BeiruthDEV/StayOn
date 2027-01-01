"""Consultas usadas tanto pela API quanto pelo servidor MCP, para os dois nunca divergirem."""

import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .agent.categories import BY_KEY
from .ingest.deadlines import BRASILIA
from .models import Checklist, Deadline, Notice, Requirement, Version
from .pncp.client import PncpRef

DEADLINE_LABELS = {
    "abertura_propostas": "Início do recebimento de propostas",
    "encerramento_propostas": "Fim do recebimento de propostas",
    "sessao_publica": "Sessão pública",
    "envio_propostas": "Limite para envio de propostas",
    "impugnacao": "Impugnação do edital",
    "esclarecimento": "Pedido de esclarecimento",
    "proposta_ajustada": "Envio da proposta ajustada",
    "envio_habilitacao": "Envio dos documentos de habilitação",
    "recurso": "Recurso",
    "validade_proposta": "Validade da proposta",
    "assinatura": "Assinatura do contrato ou da ata",
    "entrega": "Entrega ou execução",
    "pagamento": "Pagamento",
    "vigencia": "Vigência",
}


def find_notice(session: Session, reference: str) -> Notice:
    """Aceita o id interno, o número de controle do PNCP ou o link do portal."""
    notice = None
    try:
        notice = session.get(Notice, uuid.UUID(reference))
    except ValueError:
        try:
            control = PncpRef.parse(reference).control_number
        except ValueError:
            control = reference
        notice = session.scalar(select(Notice).where(Notice.pncp_id == control))
    if notice is None:
        raise LookupError("Edital não encontrado. Importe-o antes de consultar.")
    return notice


def latest_version(notice: Notice) -> Version:
    if not notice.versions:
        raise LookupError("Este edital ainda não tem versão indexada.")
    return notice.versions[-1]


def list_notices(session: Session, term: str | None = None, limit: int = 50, offset: int = 0) -> list[Notice]:
    query = select(Notice).order_by(Notice.proposals_close_at.desc().nulls_last(), Notice.created_at.desc())
    if term:
        like = f"%{term.strip()}%"
        query = query.where(
            or_(Notice.subject.ilike(like), Notice.buyer_name.ilike(like), Notice.pncp_id.ilike(like))
        )
    return list(session.scalars(query.limit(limit).offset(offset)))


def latest_checklist(session: Session, version_id: uuid.UUID) -> Checklist | None:
    return session.scalar(
        select(Checklist)
        .where(Checklist.version_id == version_id)
        .order_by(Checklist.created_at.desc())
        .limit(1)
    )


def checklist_progress(session: Session, checklist_id: uuid.UUID) -> dict[str, int]:
    return dict(
        session.execute(
            select(Requirement.status, func.count())
            .where(Requirement.checklist_id == checklist_id)
            .group_by(Requirement.status)
        ).all()
    )


def deadlines(session: Session, notice: Notice, version: Version) -> dict:
    """Datas oficiais do PNCP e prazos do documento, lado a lado, com aviso quando não batem."""
    items = []
    for kind, value in (
        ("abertura_propostas", notice.proposals_open_at),
        ("encerramento_propostas", version.proposals_close_at),
    ):
        if value:
            local = value.astimezone(BRASILIA)
            items.append(
                {
                    "kind": kind,
                    "label": DEADLINE_LABELS[kind],
                    "value": f"{local:%d/%m/%Y %H:%M}",
                    "due_at": local.isoformat(),
                    "source": "pncp",
                    "citation": None,
                }
            )
    titles = {d.id: d for d in version.documents}
    rows = session.scalars(
        select(Deadline).where(Deadline.version_id == version.id).order_by(Deadline.id)
    ).all()
    for d in rows:
        document = titles[d.document_id]
        items.append(
            {
                "kind": d.kind,
                "label": DEADLINE_LABELS[d.kind],
                "value": d.value,
                "due_at": d.due_at.astimezone(BRASILIA).isoformat() if d.due_at else None,
                "source": "documento",
                "citation": {
                    "document_id": str(d.document_id),
                    "document_title": document.title,
                    "paginated": document.paginated,
                    "page": d.page,
                    "start": d.start,
                    "end": d.end,
                    "quote": d.quote,
                },
            }
        )
    return {"items": items, "warnings": _deadline_conflicts(version, rows)}


def _deadline_conflicts(version: Version, rows: list[Deadline]) -> list[str]:
    if not version.proposals_close_at:
        return []
    official = version.proposals_close_at.astimezone(BRASILIA).date()
    dates = {
        d.due_at.astimezone(BRASILIA).date()
        for d in rows
        if d.kind in ("sessao_publica", "envio_propostas") and d.due_at
    }
    if not dates or official in dates:
        return []
    shown = ", ".join(f"{d:%d/%m/%Y}" for d in sorted(dates))
    return [
        f"O PNCP informa encerramento em {official:%d/%m/%Y}, mas o documento traz {shown}. "
        "Confirme com o órgão ou procure uma retificação."
    ]


def checklist_markdown(notice: Notice, version: Version, checklist: Checklist) -> str:
    approved = checklist.status == "approved"
    state = (
        f"Aprovado por {checklist.approved_by} em {checklist.approved_at.astimezone(BRASILIA):%d/%m/%Y %H:%M}"
        if approved
        else "RASCUNHO, ainda sem aprovação"
    )
    lines = [
        f"# Checklist: {notice.subject}",
        "",
        f"- Órgão: {notice.buyer_name}",
        f"- Edital: {notice.pncp_id or 'enviado manualmente'} (versão {version.number})",
        f"- Situação: {state}",
        "",
        "Este checklist apoia a triagem. Ele não declara a empresa habilitada e não substitui a leitura "
        "do edital.",
    ]
    visible = [r for r in checklist.requirements if r.status != "rejected"]
    for key, category in BY_KEY.items():
        items = [r for r in visible if r.category == key]
        if not items:
            continue
        lines += ["", f"## {category.label}", ""]
        for r in items:
            mark = "x" if r.status == "accepted" else " "
            lines.append(f"- [{mark}] **{r.title}**" + ("" if r.mandatory else " (condicional)"))
            for c in r.citations:
                place = "p." if c.get("paginated", True) else "bloco"
                lines.append(f"  - {c['document_title']}, {place} {c['page']}: “{c['quote']}”")
            if r.note:
                lines.append(f"  - Observação: {r.note}")
    return "\n".join(lines) + "\n"

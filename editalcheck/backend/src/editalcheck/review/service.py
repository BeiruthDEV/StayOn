"""Regras da revisão. Nada é aprovado com item pendente, e um checklist aprovado não muda mais."""

import re
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..ingest.extract import squash
from ..models import (
    Checklist,
    ChecklistStatus,
    Document,
    Page,
    Requirement,
    RequirementStatus,
    ReviewEvent,
    now,
)

EDITABLE = {"title", "category", "mandatory", "note", "status"}


class ReviewError(ValueError):
    pass


def _actor(name: str) -> str:
    name = re.sub(r"\s+", " ", name or "").strip()
    if len(name) < 2:
        raise ReviewError("Informe o nome de quem está revisando.")
    return name


def _open_checklist(session: Session, checklist_id: uuid.UUID) -> Checklist:
    # O bloqueio da linha impede que uma edição entre junto com a aprovação.
    checklist = session.get(Checklist, checklist_id, with_for_update=True)
    if checklist is None:
        raise LookupError("Checklist não encontrado.")
    if checklist.status == ChecklistStatus.APPROVED:
        raise ReviewError("Checklist aprovado não pode ser alterado. Gere um novo para esta versão.")
    return checklist


def _snapshot(r: Requirement) -> dict:
    return {k: getattr(r, k) for k in sorted(EDITABLE)}


def update_requirement(session: Session, requirement_id: uuid.UUID, actor: str, changes: dict) -> Requirement:
    actor = _actor(actor)
    requirement = session.get(Requirement, requirement_id)
    if requirement is None:
        raise LookupError("Exigência não encontrada.")
    _open_checklist(session, requirement.checklist_id)
    session.refresh(requirement)
    if unknown := set(changes) - EDITABLE:
        raise ReviewError(f"Campo não editável: {', '.join(sorted(unknown))}")
    if "title" in changes and not (changes["title"] or "").strip():
        raise ReviewError("O título não pode ficar vazio.")
    if "status" in changes and changes["status"] not in set(RequirementStatus):
        raise ReviewError("Situação inválida.")

    before = _snapshot(requirement)
    for key, value in changes.items():
        setattr(requirement, key, value)
    after = _snapshot(requirement)
    if before == after:
        return requirement
    if any(before[k] != after[k] for k in ("title", "category", "mandatory")):
        requirement.edited = True
    requirement.reviewed_by, requirement.reviewed_at = actor, now()
    action = requirement.status if before["status"] != after["status"] else "edited"
    session.add(
        ReviewEvent(
            checklist_id=requirement.checklist_id,
            requirement_id=requirement.id,
            actor=actor,
            action=action,
            before=before,
            after=after,
        )
    )
    session.flush()
    return requirement


def add_requirement(
    session: Session,
    checklist_id: uuid.UUID,
    actor: str,
    *,
    category: str,
    title: str,
    document_id: uuid.UUID,
    page: int,
    quote: str,
    mandatory: bool = True,
) -> Requirement:
    """Inclui o que o modelo não viu. A pessoa também precisa mostrar o trecho, e ele é conferido."""
    actor = _actor(actor)
    checklist = _open_checklist(session, checklist_id)
    if not title.strip():
        raise ReviewError("O título não pode ficar vazio.")
    document = session.get(Document, document_id)
    if document is None or document.version_id != checklist.version_id:
        raise ReviewError("O documento não pertence à versão deste checklist.")
    text = session.scalar(select(Page.text).where(Page.document_id == document_id, Page.number == page))
    span = find_quote(text or "", quote)
    if span is None:
        raise ReviewError(f"O trecho informado não foi encontrado na página {page}.")
    last = session.scalar(
        select(func.max(Requirement.ordinal)).where(Requirement.checklist_id == checklist_id)
    )
    requirement = Requirement(
        checklist_id=checklist_id,
        ordinal=(last if last is not None else -1) + 1,
        category=category,
        title=title.strip(),
        mandatory=mandatory,
        origin="human",
        status=RequirementStatus.ACCEPTED,
        reviewed_by=actor,
        reviewed_at=now(),
        citations=[
            {
                "document_id": str(document_id),
                "document_title": document.title,
                "paginated": document.paginated,
                "page": page,
                "start": span[0],
                "end": span[1],
                "quote": re.sub(r"\s+", " ", text[span[0] : span[1]]).strip(),
            }
        ],
    )
    session.add(requirement)
    session.flush()
    session.add(
        ReviewEvent(
            checklist_id=checklist_id,
            requirement_id=requirement.id,
            actor=actor,
            action="added",
            after=_snapshot(requirement),
        )
    )
    return requirement


def check_approvable(session: Session, checklist_id: uuid.UUID) -> Checklist:
    checklist = _open_checklist(session, checklist_id)
    counts = dict(
        session.execute(
            select(Requirement.status, func.count())
            .where(Requirement.checklist_id == checklist_id)
            .group_by(Requirement.status)
        ).all()
    )
    if pending := counts.get(RequirementStatus.PENDING, 0):
        raise ReviewError(f"Ainda há {pending} exigência(s) sem decisão.")
    if not counts.get(RequirementStatus.ACCEPTED, 0):
        raise ReviewError("Nenhuma exigência foi aceita. Não há o que aprovar.")
    return checklist


def approve(session: Session, checklist_id: uuid.UUID, actor: str) -> Checklist:
    actor = _actor(actor)
    checklist = check_approvable(session, checklist_id)
    checklist.status, checklist.approved_by, checklist.approved_at = ChecklistStatus.APPROVED, actor, now()
    session.add(ReviewEvent(checklist_id=checklist_id, actor=actor, action="approved"))
    session.flush()
    return checklist


def find_quote(text: str, quote: str) -> tuple[int, int] | None:
    """Acha o trecho ignorando espaços, quebras de linha, acentos e maiúsculas."""
    haystack, index = squash(text)
    needle, _ = squash(quote)
    if len(needle) < 8:
        return None
    at = haystack.find(needle)
    return None if at < 0 else (index[at], index[at + len(needle) - 1] + 1)

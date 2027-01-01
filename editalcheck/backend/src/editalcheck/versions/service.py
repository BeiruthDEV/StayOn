import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ingest.extract import PageText, squash
from ..ingest.segment import segment_document
from ..models import Checklist, Document, RequirementStatus, Version
from .diff import DiffResult, Located, diff_segments


def _located(session: Session, version_id: uuid.UUID, document_id: uuid.UUID | None = None) -> list[Located]:
    query = select(Document).where(Document.version_id == version_id).order_by(Document.ordinal)
    # Entre versões, compara só o que vale. Um documento escolhido à mão pode ser o substituído.
    query = query.where(Document.id == document_id if document_id else Document.status == "active")
    return [
        (str(d.id), s)
        for d in session.scalars(query)
        for s in segment_document([PageText(p.number, p.text, p.method) for p in d.pages])
    ]


def compare_versions(session: Session, before: uuid.UUID, after: uuid.UUID) -> DiffResult:
    return diff_segments(_located(session, before), _located(session, after))


def compare_documents(session: Session, before: uuid.UUID, after: uuid.UUID) -> DiffResult:
    """Serve ao caso comum no PNCP em que o edital original e o retificado estão na mesma publicação."""
    a, b = session.get_one(Document, before), session.get_one(Document, after)
    return diff_segments(_located(session, a.version_id, a.id), _located(session, b.version_id, b.id))


def broken_citations(session: Session, checklist: Checklist, version: Version) -> list[dict]:
    """Exigências já revisadas cujo trecho citado não existe mais na versão nova."""
    text = "".join(squash(p.text)[0] for d in version.documents if d.status == "active" for p in d.pages)
    out = []
    for r in checklist.requirements:
        if r.status == RequirementStatus.REJECTED:
            continue
        missing = [c for c in r.citations if squash(c["quote"])[0] not in text]
        if missing:
            out.append({"requirement_id": str(r.id), "title": r.title, "citations": missing})
    return out

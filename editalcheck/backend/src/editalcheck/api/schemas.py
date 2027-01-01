import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DocumentOut(Out):
    id: uuid.UUID
    title: str
    kind: str | None
    filename: str
    size_bytes: int
    paginated: bool
    published_at: datetime | None
    source_url: str | None
    role: str
    status: str
    superseded_by: uuid.UUID | None
    page_count: int
    unreadable_pages: int


class VersionOut(Out):
    id: uuid.UUID
    number: int
    captured_at: datetime
    warnings: list[str]
    documents: list[DocumentOut]


class NoticeSummary(Out):
    id: uuid.UUID
    pncp_id: str | None
    buyer_name: str
    state: str | None
    city: str | None
    subject: str
    modality: str | None
    number: str | None
    estimated_value: float | None
    published_at: datetime | None
    proposals_open_at: datetime | None
    proposals_close_at: datetime | None
    source_url: str | None
    version_count: int
    checklist_status: str | None
    checklist_progress: dict[str, int]


class NoticeOut(NoticeSummary):
    versions: list[VersionOut]


class RequirementOut(Out):
    id: uuid.UUID
    category: str
    title: str
    mandatory: bool
    citations: list[dict]
    flags: list[str]
    status: str
    origin: str
    edited: bool
    note: str | None
    reviewed_by: str | None
    reviewed_at: datetime | None


class ChecklistOut(Out):
    id: uuid.UUID
    version_id: uuid.UUID
    status: str
    model: str
    trace: dict
    created_at: datetime
    approved_at: datetime | None
    approved_by: str | None
    requirements: list[RequirementOut]


class EventOut(Out):
    id: int
    requirement_id: uuid.UUID | None
    actor: str
    action: str
    before: dict | None
    after: dict | None
    created_at: datetime


class JobOut(Out):
    id: uuid.UUID
    kind: str
    status: str
    message: str
    progress: float
    result: dict | None


class ImportIn(BaseModel):
    reference: str = Field(min_length=8, max_length=300)


class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    strategy: Literal["text", "vector", "hybrid", "hybrid_rrf"] = "hybrid"
    version_id: uuid.UUID | None = None


class RequirementPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    actor: str = Field(max_length=120)
    title: str | None = Field(None, max_length=300)
    category: str | None = None
    mandatory: bool | None = None
    note: str | None = Field(None, max_length=2000)
    status: Literal["pending", "accepted", "rejected"] | None = None


class RequirementIn(BaseModel):
    actor: str = Field(max_length=120)
    category: str
    title: str = Field(min_length=3, max_length=300)
    mandatory: bool = True
    document_id: uuid.UUID
    page: int = Field(ge=1)
    quote: str = Field(min_length=8, max_length=2000)


class ApproveIn(BaseModel):
    actor: str = Field(max_length=120)

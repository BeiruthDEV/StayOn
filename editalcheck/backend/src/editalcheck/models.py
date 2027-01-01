import enum
import uuid
from datetime import UTC, datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    BigInteger,
    Boolean,
    Computed,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    type_annotation_map = {dict: JSONB, list: JSONB, datetime: DateTime(timezone=True)}


class ChecklistStatus(enum.StrEnum):
    IN_REVIEW = "in_review"
    APPROVED = "approved"


class RequirementStatus(enum.StrEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class Notice(Base):
    """Uma contratação publicada (o "edital"), identificada pelo número de controle do PNCP."""

    __tablename__ = "notices"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    pncp_id: Mapped[str | None] = mapped_column(String(64), unique=True)
    buyer_cnpj: Mapped[str | None] = mapped_column(String(14))
    buyer_name: Mapped[str] = mapped_column(Text, default="")
    state: Mapped[str | None] = mapped_column(String(2))
    city: Mapped[str | None] = mapped_column(Text)
    subject: Mapped[str] = mapped_column(Text, default="")
    modality: Mapped[str | None] = mapped_column(Text)
    number: Mapped[str | None] = mapped_column(Text)
    estimated_value: Mapped[float | None] = mapped_column(Numeric(18, 2))
    published_at: Mapped[datetime | None]
    proposals_open_at: Mapped[datetime | None]
    proposals_close_at: Mapped[datetime | None]
    source_url: Mapped[str | None] = mapped_column(Text)
    raw: Mapped[dict] = mapped_column(default=dict)
    created_at: Mapped[datetime] = mapped_column(default=now)

    versions: Mapped[list["Version"]] = relationship(
        back_populates="notice", order_by="Version.number", cascade="all, delete-orphan"
    )


class Version(Base):
    """Fotografia do conjunto de arquivos de um edital. Arquivos diferentes geram outra versão."""

    __tablename__ = "versions"
    __table_args__ = (UniqueConstraint("notice_id", "number"), UniqueConstraint("notice_id", "fingerprint"))

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    notice_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("notices.id", ondelete="CASCADE"), index=True)
    number: Mapped[int] = mapped_column(Integer)
    fingerprint: Mapped[str] = mapped_column(String(64))
    embed_model: Mapped[str | None] = mapped_column(Text)
    proposals_close_at: Mapped[datetime | None]
    warnings: Mapped[list] = mapped_column(default=list)
    captured_at: Mapped[datetime] = mapped_column(default=now)

    notice: Mapped[Notice] = relationship(back_populates="versions")
    documents: Mapped[list["Document"]] = relationship(
        back_populates="version", order_by="Document.ordinal", cascade="all, delete-orphan"
    )


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("versions.id", ondelete="CASCADE"), index=True)
    ordinal: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(Text)
    kind: Mapped[str | None] = mapped_column(Text)
    filename: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    paginated: Mapped[bool] = mapped_column(Boolean, default=True)
    published_at: Mapped[datetime | None]
    source_url: Mapped[str | None] = mapped_column(Text)
    storage_path: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(12), default="anexo")
    # active: vale e é indexado | superseded: trocado por outro | auxiliary: não faz parte do edital
    status: Mapped[str] = mapped_column(String(12), default="active")
    superseded_by: Mapped[uuid.UUID | None]

    version: Mapped[Version] = relationship(back_populates="documents")
    pages: Mapped[list["Page"]] = relationship(
        back_populates="document", order_by="Page.number", cascade="all, delete-orphan"
    )


class Page(Base):
    __tablename__ = "pages"
    __table_args__ = (UniqueConstraint("document_id", "number"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    document_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"), index=True)
    number: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text)
    # text: camada de texto do arquivo; ocr: reconhecida por imagem; empty: nada legível
    method: Mapped[str] = mapped_column(String(8), default="text")

    document: Mapped[Document] = relationship(back_populates="pages")


class Chunk(Base):
    __tablename__ = "chunks"
    __table_args__ = (Index("ix_chunks_tsv", "tsv", postgresql_using="gin"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("versions.id", ondelete="CASCADE"), index=True)
    document_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"))
    ordinal: Mapped[int] = mapped_column(Integer)
    section: Mapped[str] = mapped_column(Text, default="")
    text: Mapped[str] = mapped_column(Text)
    page_start: Mapped[int] = mapped_column(Integer)
    page_end: Mapped[int] = mapped_column(Integer)
    # [{"page": 12, "start": 340, "end": 612}], posições dentro de Page.text
    segments: Mapped[list] = mapped_column(default=list)
    # Dimensão livre de propósito: trocar de modelo de embedding só exige reindexar.
    embedding: Mapped[list[float] | None] = mapped_column(Vector())
    tsv: Mapped[str] = mapped_column(
        TSVECTOR, Computed("to_tsvector('portuguese', section || ' ' || text)", persisted=True)
    )


class Deadline(Base):
    __tablename__ = "deadlines"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("versions.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(40))
    value: Mapped[str] = mapped_column(Text)
    due_at: Mapped[datetime | None]
    source: Mapped[str] = mapped_column(String(12))  # pncp | documento
    document_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"))
    page: Mapped[int | None]
    start: Mapped[int | None]
    end: Mapped[int | None]
    quote: Mapped[str | None] = mapped_column(Text)


class Checklist(Base):
    __tablename__ = "checklists"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("versions.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(16), default=ChecklistStatus.IN_REVIEW)
    model: Mapped[str] = mapped_column(Text, default="")
    trace: Mapped[dict] = mapped_column(default=dict)
    created_at: Mapped[datetime] = mapped_column(default=now)
    approved_at: Mapped[datetime | None]
    approved_by: Mapped[str | None] = mapped_column(Text)

    requirements: Mapped[list["Requirement"]] = relationship(
        back_populates="checklist", order_by="Requirement.ordinal", cascade="all, delete-orphan"
    )


class Requirement(Base):
    __tablename__ = "requirements"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    checklist_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("checklists.id", ondelete="CASCADE"), index=True
    )
    ordinal: Mapped[int] = mapped_column(Integer)
    category: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(Text)
    mandatory: Mapped[bool] = mapped_column(Boolean, default=True)
    # [{"document_id", "document_title", "page", "start", "end", "quote"}]
    citations: Mapped[list] = mapped_column(default=list)
    flags: Mapped[list] = mapped_column(default=list)
    score: Mapped[float | None] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(16), default=RequirementStatus.PENDING)
    origin: Mapped[str] = mapped_column(String(8), default="ai")  # ai | human
    edited: Mapped[bool] = mapped_column(Boolean, default=False)
    note: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime | None]

    checklist: Mapped[Checklist] = relationship(back_populates="requirements")


class ReviewEvent(Base):
    """Trilha de auditoria: quem decidiu o quê, com o antes e o depois. Nunca é alterada."""

    __tablename__ = "review_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    checklist_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("checklists.id", ondelete="CASCADE"), index=True
    )
    requirement_id: Mapped[uuid.UUID | None]
    actor: Mapped[str] = mapped_column(Text)
    action: Mapped[str] = mapped_column(String(16))
    before: Mapped[dict | None]
    after: Mapped[dict | None]
    created_at: Mapped[datetime] = mapped_column(default=now)


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kind: Mapped[str] = mapped_column(String(24))
    status: Mapped[str] = mapped_column(String(12), default="queued")  # queued|running|done|failed
    message: Mapped[str] = mapped_column(Text, default="")
    progress: Mapped[float] = mapped_column(Float, default=0)
    result: Mapped[dict | None]
    created_at: Mapped[datetime] = mapped_column(default=now)
    finished_at: Mapped[datetime | None]

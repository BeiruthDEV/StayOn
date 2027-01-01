"""Traz um edital do PNCP (ou de um envio manual), guarda uma versão e deixa tudo indexado."""

import hashlib
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..llm import Ollama
from ..models import Chunk, Deadline, Document, Notice, Page, Version
from ..pncp.client import PncpClient, PncpRef
from .classify import classify
from .deadlines import BRASILIA, find_deadlines
from .extract import ExtractedFile, PageText, UnsupportedFile, extract, ocr_available
from .segment import build_chunks, segment_document

Progress = Callable[[float, str], None]


def _silent(_fraction: float, _message: str) -> None: ...


@dataclass
class SourceFile:
    data: bytes
    filename: str
    title: str
    kind: str | None = None
    published_at: datetime | None = None
    source_url: str | None = None


@dataclass
class ImportResult:
    notice_id: uuid.UUID
    version_id: uuid.UUID
    version_number: int
    created: bool


def pncp_datetime(value: str | None) -> datetime | None:
    if not value:
        return None
    parsed = datetime.fromisoformat(value)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=BRASILIA)


def import_from_pncp(
    session: Session,
    ref: PncpRef,
    client: PncpClient | None = None,
    llm: Ollama | None = None,
    progress: Progress = _silent,
) -> ImportResult:
    client = client or PncpClient()
    progress(0.02, "Consultando o edital no PNCP")
    meta = client.notice(ref)
    files = [f for f in client.files(ref) if f.get("statusAtivo", True)]
    if not files:
        raise UnsupportedFile("Este edital não tem arquivos publicados no PNCP.")

    sources = []
    for i, f in enumerate(files):
        title = f.get("titulo") or f"Arquivo {f['sequencialDocumento']}"
        progress(0.05 + 0.25 * i / len(files), f"Baixando {title}")
        data, filename = client.download(ref, f["sequencialDocumento"])
        sources.append(
            SourceFile(
                data=data,
                filename=filename or title,
                title=title,
                kind=f.get("tipoDocumentoNome"),
                published_at=pncp_datetime(f.get("dataPublicacaoPncp")),
                source_url=f.get("url") or f.get("uri"),
            )
        )

    notice = session.scalar(select(Notice).where(Notice.pncp_id == ref.control_number))
    if notice is None:
        notice = Notice(pncp_id=ref.control_number)
        session.add(notice)
    _apply_metadata(notice, ref, meta)
    return store_version(session, notice, sources, llm, progress)


def _apply_metadata(notice: Notice, ref: PncpRef, meta: dict) -> None:
    buyer, unit = meta.get("orgaoEntidade") or {}, meta.get("unidadeOrgao") or {}
    notice.buyer_cnpj = ref.cnpj
    notice.buyer_name = buyer.get("razaoSocial") or ""
    notice.state, notice.city = unit.get("ufSigla"), unit.get("municipioNome")
    notice.subject = meta.get("objetoCompra") or ""
    notice.modality = meta.get("modalidadeNome")
    notice.number = meta.get("numeroCompra")
    notice.estimated_value = meta.get("valorTotalEstimado") or None
    notice.published_at = pncp_datetime(meta.get("dataPublicacaoPncp"))
    notice.proposals_open_at = pncp_datetime(meta.get("dataAberturaProposta"))
    notice.proposals_close_at = pncp_datetime(meta.get("dataEncerramentoProposta"))
    notice.source_url = ref.portal_url
    notice.raw = meta


def store_version(
    session: Session,
    notice: Notice,
    sources: list[SourceFile],
    llm: Ollama | None = None,
    progress: Progress = _silent,
) -> ImportResult:
    """Cria uma versão nova só se o conteúdo dos arquivos mudou desde a última importação."""
    session.add(notice)
    session.flush()
    extracted: list[tuple[SourceFile, ExtractedFile]] = []
    warnings: list[str] = []
    seen: set[str] = set()
    for i, source in enumerate(sources):
        progress(0.3 + 0.2 * i / len(sources), f"Lendo {source.title}")
        try:
            files = extract(source.data, source.filename)
        except UnsupportedFile as e:
            warnings.append(f"{source.title}: {e}")
            continue
        for f in files:
            digest = hashlib.sha256(f.data).hexdigest()
            if digest not in seen:
                seen.add(digest)
                extracted.append((source, f))
    if not extracted:
        raise UnsupportedFile("Nenhum arquivo pôde ser lido. " + " ".join(warnings))

    fingerprint = hashlib.sha256("".join(sorted(seen)).encode()).hexdigest()
    existing = session.scalar(
        select(Version).where(Version.notice_id == notice.id, Version.fingerprint == fingerprint)
    )
    if existing:
        existing.proposals_close_at = notice.proposals_close_at
        return ImportResult(notice.id, existing.id, existing.number, created=False)

    last = session.scalar(
        select(Version.number).where(Version.notice_id == notice.id).order_by(Version.number.desc()).limit(1)
    )
    version = Version(
        notice_id=notice.id,
        number=(last or 0) + 1,
        fingerprint=fingerprint,
        proposals_close_at=notice.proposals_close_at,
    )
    session.add(version)
    session.flush()

    documents = []
    for ordinal, (source, f) in enumerate(extracted):
        same_name = f.filename == source.filename
        document = Document(
            version_id=version.id,
            ordinal=ordinal,
            title=source.title if same_name else f.filename,
            kind=source.kind,
            filename=f.filename,
            sha256=hashlib.sha256(f.data).hexdigest(),
            size_bytes=len(f.data),
            paginated=f.paginated,
            published_at=source.published_at,
            source_url=source.source_url,
            storage_path=_store_file(f.data),
        )
        document.pages = [Page(number=p.number, text=p.text, method=p.method) for p in f.pages]
        documents.append(document)
    warnings += classify(documents)
    # O edital vem primeiro na lista, e o que não vale como edital vai para o fim.
    position = {"edital": 0, "retificacao": 1, "referencia": 2, "anexo": 3, "auxiliar": 5}
    documents.sort(key=lambda d: (d.status != "active", position[d.role], d.ordinal))
    for ordinal, document in enumerate(documents):
        document.ordinal = ordinal
        if document.status == "active":
            warnings += _coverage_warnings(document)
    session.add_all(documents)
    version.warnings = warnings
    session.flush()
    index_version(session, version, llm, progress)
    return ImportResult(notice.id, version.id, version.number, created=True)


def _coverage_warnings(document: Document) -> list[str]:
    """Página sem texto não pode sumir em silêncio: a exigência pode estar justamente nela."""
    out = []
    empty = [p.number for p in document.pages if p.method == "empty"]
    if empty:
        hint = "" if ocr_available() else " Instale o Tesseract para ler páginas digitalizadas."
        out.append(f"{document.title}: páginas sem texto legível ({_ranges(empty)}).{hint}")
    ocr = [p.number for p in document.pages if p.method == "ocr"]
    if ocr:
        out.append(f"{document.title}: páginas lidas por OCR, confira no original ({_ranges(ocr)}).")
    return out


def _ranges(numbers: list[int]) -> str:
    parts: list[list[int]] = []
    for n in numbers:
        if parts and n == parts[-1][1] + 1:
            parts[-1][1] = n
        else:
            parts.append([n, n])
    return ", ".join(str(a) if a == b else f"{a} a {b}" for a, b in parts)


def _store_file(data: bytes) -> str:
    digest = hashlib.sha256(data).hexdigest()
    relative = Path(digest[:2]) / digest
    path = get_settings().storage_dir / relative
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return str(relative)


def read_stored(document: Document) -> bytes:
    return (get_settings().storage_dir / document.storage_path).read_bytes()


def index_version(
    session: Session, version: Version, llm: Ollama | None = None, progress: Progress = _silent
) -> int:
    """Refaz trechos, embeddings e prazos. Serve também para trocar de modelo de embedding."""
    llm = llm or Ollama()
    session.execute(delete(Chunk).where(Chunk.version_id == version.id))
    session.execute(delete(Deadline).where(Deadline.version_id == version.id))
    documents = session.scalars(
        select(Document)
        .where(Document.version_id == version.id, Document.status == "active")
        .order_by(Document.ordinal)
    ).all()

    chunks: list[Chunk] = []
    for document in documents:
        segments = segment_document([PageText(p.number, p.text, p.method) for p in document.pages])
        for draft in build_chunks(segments, document.title):
            chunks.append(
                Chunk(
                    version_id=version.id,
                    document_id=document.id,
                    ordinal=len(chunks),
                    section=draft.section,
                    text=draft.text,
                    page_start=draft.segments[0].page,
                    page_end=draft.segments[-1].page,
                    segments=[{"page": s.page, "start": s.start, "end": s.end} for s in draft.segments],
                )
            )
        for d in find_deadlines(segments):
            session.add(
                Deadline(
                    version_id=version.id,
                    kind=d.kind,
                    value=d.value,
                    due_at=d.due_at,
                    source="documento",
                    document_id=document.id,
                    page=d.segment.page,
                    start=d.segment.start,
                    end=d.segment.end,
                    quote=d.segment.text,
                )
            )

    batch = get_settings().embed_batch
    for i in range(0, len(chunks), batch):
        part = chunks[i : i + batch]
        progress(0.5 + 0.5 * i / max(1, len(chunks)), f"Indexando trecho {i + 1} de {len(chunks)}")
        for chunk, vector in zip(
            part, llm.embed_documents([f"{c.section}\n{c.text}" for c in part]), strict=True
        ):
            chunk.embedding = vector
    session.add_all(chunks)
    version.embed_model = get_settings().embed_model
    session.flush()
    return len(chunks)

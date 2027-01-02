import csv
import io
import json
import uuid
from collections.abc import Iterator
from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langgraph.checkpoint.postgres import PostgresSaver
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .. import jobs, services
from ..agent.categories import BY_KEY, CATEGORIES
from ..agent.checklist import ChecklistAgent
from ..agent.qa import QaAgent
from ..config import get_settings
from ..db import session_scope
from ..ingest.extract import locate_on_page, ocr_available, render_page
from ..ingest.importer import SourceFile, import_from_pncp, read_stored, store_version
from ..llm import LlmError, Ollama
from ..models import Checklist, Document, Job, Notice, Page, Requirement, ReviewEvent, Version
from ..pncp.client import PncpClient, PncpError, PncpRef
from ..retrieval.rerank import get_reranker
from ..retrieval.search import Searcher, StaleIndex, Strategy
from ..review.service import ReviewError, add_requirement, check_approvable, update_requirement
from ..versions.diff import DiffResult
from ..versions.service import broken_citations, compare_documents, compare_versions
from .schemas import (
    ApproveIn,
    AskIn,
    ChecklistOut,
    EventOut,
    ImportIn,
    JobOut,
    NoticeOut,
    NoticeSummary,
    RequirementIn,
    RequirementOut,
    RequirementPatch,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    jobs.fail_interrupted()
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as saver:
        saver.setup()
    yield


app = FastAPI(title="EditalCheck", version="0.1.0", lifespan=lifespan, openapi_url="/api/openapi.json")
app.add_middleware(
    CORSMiddleware, allow_origins=get_settings().cors_origins, allow_methods=["*"], allow_headers=["*"]
)


def get_session() -> Iterator[Session]:
    with session_scope() as session:
        yield session


Db = Annotated[Session, Depends(get_session, scope="function")]


def _handler(status: int):
    async def handle(_request: Request, error: Exception) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=status)

    return handle


app.add_exception_handler(LookupError, _handler(404))
app.add_exception_handler(ReviewError, _handler(409))
app.add_exception_handler(StaleIndex, _handler(409))
app.add_exception_handler(PncpError, _handler(502))
app.add_exception_handler(LlmError, _handler(503))


def _get[T](session: Session, model: type[T], key: uuid.UUID, label: str) -> T:
    found = session.get(model, key)
    if found is None:
        raise LookupError(f"{label} não encontrado.")
    return found


def _version(session: Session, notice: Notice, version_id: uuid.UUID | None) -> Version:
    if version_id is None:
        return services.latest_version(notice)
    version = _get(session, Version, version_id, "Versão")
    if version.notice_id != notice.id:
        raise LookupError("A versão não é deste edital.")
    return version


def _summary(session: Session, notice: Notice) -> dict:
    checklist = services.latest_checklist(session, notice.versions[-1].id) if notice.versions else None
    fields = {c.key: getattr(notice, c.key) for c in Notice.__table__.columns if c.key != "raw"}
    return fields | {
        "version_count": len(notice.versions),
        "checklist_status": checklist.status if checklist else None,
        "checklist_progress": services.checklist_progress(session, checklist.id) if checklist else {},
    }


@app.get("/api/health")
def health(session: Db) -> dict:
    """Diz o que está de pé, para a interface explicar o que falta em vez de só falhar."""
    settings = get_settings()
    session.execute(text("SELECT 1"))
    try:
        installed = Ollama().models()
    except LlmError:
        installed = None
    wanted = {"llm": settings.llm_model, "embedding": settings.embed_model}
    return {
        "database": True,
        "ollama": installed is not None,
        "models": {
            role: {"name": name, "ready": installed is not None and name in installed}
            for role, name in wanted.items()
        },
        "reranker": get_reranker() is not None,
        "ocr": ocr_available(),
    }


@app.get("/api/categories")
def categories() -> list[dict]:
    return [{"key": c.key, "label": c.label} for c in CATEGORIES]


@app.get("/api/pncp/search")
def pncp_search(
    term: str = "",
    state: str | None = Query(None, pattern="^[A-Z]{2}$"),
    days: int = Query(7, ge=1, le=30),
    modality: int = Query(6, ge=1, le=14),
    pages: int = Query(3, ge=1, le=10),
) -> dict:
    """A consulta pública não pesquisa por palavra, então o filtro pelo objeto é feito aqui."""
    client, today = PncpClient(), date.today()
    words, items, scanned, total_pages = term.lower().split(), [], 0, 0
    for page in range(1, pages + 1):
        result = client.published(today - timedelta(days=days), today, modality, state, page)
        total_pages = result.get("totalPaginas", 0)
        for n in result["data"]:
            scanned += 1
            subject = n.get("objetoCompra") or ""
            if all(w in subject.lower() for w in words):
                unit = n.get("unidadeOrgao") or {}
                items.append(
                    {
                        "pncp_id": n["numeroControlePNCP"],
                        "subject": subject,
                        "buyer_name": (n.get("orgaoEntidade") or {}).get("razaoSocial"),
                        "state": unit.get("ufSigla"),
                        "city": unit.get("municipioNome"),
                        "proposals_close_at": n.get("dataEncerramentoProposta"),
                        "estimated_value": n.get("valorTotalEstimado"),
                    }
                )
        if page >= total_pages:
            break
    return {"items": items, "scanned": scanned, "pages_read": min(pages, total_pages), "pages": total_pages}


@app.post("/api/notices/import", status_code=202)
def import_notice(body: ImportIn) -> dict:
    try:
        ref = PncpRef.parse(body.reference)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e

    def work(progress: jobs.Progress) -> dict:
        with session_scope() as session:
            r = import_from_pncp(session, ref, progress=progress)
            return {"notice_id": str(r.notice_id), "version": r.version_number, "created": r.created}

    return {"job_id": jobs.submit("import", work)}


@app.post("/api/notices/upload", status_code=202)
def upload_notice(
    subject: Annotated[str, Form(min_length=3, max_length=500)],
    files: Annotated[list[UploadFile], File()],
    buyer_name: Annotated[str, Form(max_length=300)] = "",
    notice_id: Annotated[uuid.UUID | None, Form()] = None,
) -> dict:
    """Para editais fora do PNCP, ou para incluir à mão uma versão retificada de um já importado."""
    limit = get_settings().max_download_mb * 1024 * 1024
    sources = []
    for f in files:
        data = f.file.read(limit + 1)
        if len(data) > limit:
            raise HTTPException(413, f"{f.filename} passa do limite de {get_settings().max_download_mb} MB.")
        name = (f.filename or "arquivo").replace("\\", "/").split("/")[-1]
        sources.append(SourceFile(data=data, filename=name, title=name))

    def work(progress: jobs.Progress) -> dict:
        with session_scope() as session:
            notice = session.get(Notice, notice_id) if notice_id else None
            if notice_id and notice is None:
                raise LookupError("Edital não encontrado.")
            notice = notice or Notice(subject=subject, buyer_name=buyer_name)
            r = store_version(session, notice, sources, progress=progress)
            return {"notice_id": str(r.notice_id), "version": r.version_number, "created": r.created}

    return {"job_id": jobs.submit("upload", work)}


@app.get("/api/jobs/{job_id}", response_model=JobOut)
def job(job_id: uuid.UUID, session: Db):
    return _get(session, Job, job_id, "Tarefa")


@app.get("/api/notices", response_model=list[NoticeSummary])
def notices(
    session: Db, term: str | None = None, limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0)
):
    return [_summary(session, n) for n in services.list_notices(session, term, limit, offset)]


@app.get("/api/notices/{notice_id}", response_model=NoticeOut)
def notice_detail(notice_id: uuid.UUID, session: Db):
    notice = _get(session, Notice, notice_id, "Edital")
    versions = [
        {
            "id": v.id,
            "number": v.number,
            "captured_at": v.captured_at,
            "warnings": v.warnings,
            "documents": [
                {c.key: getattr(d, c.key) for c in Document.__table__.columns}
                | {
                    "page_count": len(d.pages),
                    "unreadable_pages": sum(p.method == "empty" for p in d.pages),
                }
                for d in v.documents
            ],
        }
        for v in notice.versions
    ]
    return _summary(session, notice) | {"versions": versions}


@app.delete("/api/notices/{notice_id}", status_code=204)
def delete_notice(notice_id: uuid.UUID, session: Db) -> None:
    session.delete(_get(session, Notice, notice_id, "Edital"))


@app.get("/api/notices/{notice_id}/deadlines")
def notice_deadlines(notice_id: uuid.UUID, session: Db, version_id: uuid.UUID | None = None) -> dict:
    notice = _get(session, Notice, notice_id, "Edital")
    return services.deadlines(session, notice, _version(session, notice, version_id))


@app.get("/api/notices/{notice_id}/search")
def search(
    notice_id: uuid.UUID,
    session: Db,
    q: str = Query(min_length=2, max_length=300),
    strategy: Strategy = Strategy.HYBRID,
    k: int = Query(5, ge=1, le=20),
    version_id: uuid.UUID | None = None,
) -> list[dict]:
    version = _version(session, _get(session, Notice, notice_id, "Edital"), version_id)
    return [h.__dict__ for h in Searcher(session).search(version.id, q, strategy, k)]


@app.post("/api/notices/{notice_id}/ask")
def ask(notice_id: uuid.UUID, body: AskIn, session: Db) -> dict:
    version = _version(session, _get(session, Notice, notice_id, "Edital"), body.version_id)
    answer = QaAgent(session).ask(version.id, body.question, Strategy(body.strategy)).as_dict()
    answer.pop("raw")
    return answer


@app.get("/api/documents/{document_id}/pages/{number}")
def page(document_id: uuid.UUID, number: int, session: Db) -> dict:
    found = session.scalar(select(Page).where(Page.document_id == document_id, Page.number == number))
    if found is None:
        raise LookupError("Página não encontrada.")
    return {"number": found.number, "text": found.text, "method": found.method}


@app.get("/api/documents/{document_id}/pages/{number}/image")
def page_image(document_id: uuid.UUID, number: int, session: Db) -> Response:
    document = _paginated(session, document_id, number)
    return Response(
        render_page(read_stored(document), number),
        media_type="image/webp",
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@app.get("/api/documents/{document_id}/pages/{number}/highlight")
def page_highlight(
    document_id: uuid.UUID, number: int, session: Db, start: int = Query(ge=0), end: int = Query(ge=1)
) -> dict:
    """Onde o trecho citado está na imagem da página. Em página de OCR não há posição e a lista vem vazia."""
    document = _paginated(session, document_id, number)
    found = next(p for p in document.pages if p.number == number)
    if found.method != "text":
        return {"rects": []}
    return {"rects": locate_on_page(read_stored(document), number, found.text, start, end)}


def _paginated(session: Session, document_id: uuid.UUID, number: int) -> Document:
    document = _get(session, Document, document_id, "Documento")
    if not document.paginated or not 1 <= number <= len(document.pages):
        raise LookupError("Página não encontrada.")
    return document


@app.get("/api/documents/{document_id}/file")
def document_file(document_id: uuid.UUID, session: Db) -> Response:
    document = _get(session, Document, document_id, "Documento")
    data = read_stored(document)
    kind = (
        "application/pdf"
        if data[:1024].lstrip().startswith(b"%PDF-")
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    # O arquivo veio de terceiros: nunca é interpretado como página do próprio site.
    headers = {"X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox"}
    return Response(data, media_type=kind, headers=headers)


@app.post("/api/versions/{version_id}/checklist", status_code=202)
def generate_checklist(version_id: uuid.UUID, session: Db) -> dict:
    _get(session, Version, version_id, "Versão")

    def work(progress: jobs.Progress) -> dict:
        with PostgresSaver.from_conn_string(get_settings().psycopg_url) as saver:
            checklist_id = ChecklistAgent(saver, progress=progress).generate(version_id)
        return {"checklist_id": str(checklist_id)}

    return {"job_id": jobs.submit("checklist", work)}


@app.get("/api/versions/{version_id}/checklist", response_model=ChecklistOut | None)
def version_checklist(version_id: uuid.UUID, session: Db):
    return services.latest_checklist(session, version_id)


@app.patch("/api/requirements/{requirement_id}", response_model=RequirementOut)
def patch_requirement(requirement_id: uuid.UUID, body: RequirementPatch, session: Db):
    changes = body.model_dump(exclude_unset=True, exclude={"actor"})
    if any(v is None for k, v in changes.items() if k != "note"):
        raise HTTPException(422, "Só a observação pode ficar vazia.")
    if changes.get("category", "proposta") not in BY_KEY:
        raise HTTPException(422, "Categoria desconhecida.")
    return update_requirement(session, requirement_id, body.actor, changes)


@app.post("/api/checklists/{checklist_id}/requirements", response_model=RequirementOut, status_code=201)
def create_requirement(checklist_id: uuid.UUID, body: RequirementIn, session: Db):
    if body.category not in BY_KEY:
        raise HTTPException(422, "Categoria desconhecida.")
    return add_requirement(session, checklist_id, **body.model_dump())


@app.post("/api/checklists/{checklist_id}/approve", response_model=ChecklistOut)
def approve_checklist(checklist_id: uuid.UUID, body: ApproveIn, session: Db):
    """Retoma o grafo parado na revisão. As regras são conferidas antes, para o erro voltar legível."""
    check_approvable(session, checklist_id)
    if len(body.actor.strip()) < 2:
        raise ReviewError("Informe o nome de quem está aprovando.")
    # Solta o bloqueio da linha: quem grava a aprovação é o nó do grafo, em outra conexão.
    session.commit()
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as saver:
        agent = ChecklistAgent(saver)
        if not agent.waiting_for_review(checklist_id):
            raise ReviewError("Este checklist não está aguardando revisão.")
        agent.resume_with_approval(checklist_id, body.actor)
    session.expire_all()
    return _get(session, Checklist, checklist_id, "Checklist")


@app.get("/api/checklists/{checklist_id}/events", response_model=list[EventOut])
def checklist_events(checklist_id: uuid.UUID, session: Db):
    return session.scalars(
        select(ReviewEvent).where(ReviewEvent.checklist_id == checklist_id).order_by(ReviewEvent.id.desc())
    ).all()


@app.get("/api/checklists/{checklist_id}/export.{kind}")
def export_checklist(checklist_id: uuid.UUID, kind: str, session: Db) -> Response:
    checklist = _get(session, Checklist, checklist_id, "Checklist")
    version = session.get_one(Version, checklist.version_id)
    if kind == "md":
        body, media = services.checklist_markdown(version.notice, version, checklist), "text/markdown"
    elif kind == "csv":
        body, media = "\ufeff" + _csv(checklist.requirements), "text/csv"
    else:
        raise LookupError("Formato não suportado. Use md ou csv.")
    headers = {"Content-Disposition": f'attachment; filename="checklist-{checklist_id}.{kind}"'}
    return Response(body, media_type=f"{media}; charset=utf-8", headers=headers)


def _csv(requirements: list[Requirement]) -> str:
    def safe(value: object) -> str:
        # Célula começando com estes sinais vira fórmula no Excel, e o texto veio de um documento alheio.
        shown = str(value or "")
        return "'" + shown if shown[:1] in "=+-@\t\r" else shown

    out = io.StringIO()
    writer = csv.writer(out, delimiter=";")
    writer.writerow(
        ["categoria", "exigencia", "obrigatoria", "situacao", "documento", "pagina", "trecho", "obs"]
    )
    for r in requirements:
        for c in r.citations or [{}]:
            row = [
                BY_KEY[r.category].label,
                r.title,
                "sim" if r.mandatory else "condicional",
                r.status,
                c.get("document_title"),
                c.get("page"),
                c.get("quote"),
                r.note,
            ]
            writer.writerow([safe(v) for v in row])
    return out.getvalue()


def _diff_out(session: Session, result: DiffResult) -> dict:
    ids = {d for c in result.changes for d in (c.before_document, c.after_document) if d}
    titles = dict(
        session.execute(
            select(Document.id, Document.title).where(Document.id.in_([uuid.UUID(i) for i in ids]))
        ).all()
    )

    def side(segment, document_id) -> dict | None:
        if segment is None:
            return None
        return {
            "document_id": document_id,
            "document_title": titles[uuid.UUID(document_id)],
            "page": segment.page,
            "start": segment.start,
            "end": segment.end,
            "quote": segment.text,
        }

    changes = [
        {
            "kind": c.kind,
            "tags": c.tags,
            "words": c.words,
            "before": side(c.before, c.before_document),
            "after": side(c.after, c.after_document),
        }
        for c in result.changes
    ]
    return {"changes": changes, "unchanged": result.unchanged, "renumbered": result.renumbered}


@app.get("/api/notices/{notice_id}/diff")
def version_diff(notice_id: uuid.UUID, before: uuid.UUID, after: uuid.UUID, session: Db) -> dict:
    notice = _get(session, Notice, notice_id, "Edital")
    old, new = _version(session, notice, before), _version(session, notice, after)
    checklist = services.latest_checklist(session, old.id)
    return _diff_out(session, compare_versions(session, old.id, new.id)) | {
        "broken_citations": broken_citations(session, checklist, new) if checklist else []
    }


@app.get("/api/documents/diff")
def document_diff(before: uuid.UUID, after: uuid.UUID, session: Db) -> dict:
    for i in (before, after):
        _get(session, Document, i, "Documento")
    return _diff_out(session, compare_documents(session, before, after)) | {"broken_citations": []}


@app.get("/api/benchmark")
def benchmark() -> dict:
    path = get_settings().benchmark_dir / "summary.json"
    if not path.exists():
        raise LookupError("O benchmark ainda não foi executado.")
    return json.loads(path.read_text(encoding="utf-8"))

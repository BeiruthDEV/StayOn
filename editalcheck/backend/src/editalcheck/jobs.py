"""Tarefas demoradas (importar, gerar checklist) fora da requisição, com progresso gravado no banco.

Uma fila simples em memória basta para um servidor: o gargalo é o modelo, que atende um pedido por vez.
"""

import logging
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import update

from .db import session_scope
from .ingest.extract import UnsupportedFile
from .llm import LlmError
from .models import Job, now
from .pncp.client import PncpError

log = logging.getLogger(__name__)
_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="job")

Progress = Callable[[float, str], None]
EXPECTED = (PncpError, LlmError, UnsupportedFile, LookupError, ValueError)


def submit(kind: str, work: Callable[[Progress], dict]) -> uuid.UUID:
    with session_scope() as session:
        job = Job(kind=kind, message="Na fila")
        session.add(job)
        session.flush()
        job_id = job.id
    _pool.submit(_run, job_id, work)
    return job_id


def _update(job_id: uuid.UUID, **values) -> None:
    with session_scope() as session:
        session.execute(update(Job).where(Job.id == job_id).values(**values))


def _run(job_id: uuid.UUID, work: Callable[[Progress], dict]) -> None:
    try:
        _update(job_id, status="running", message="Começando")
        result = work(lambda fraction, message: _update(job_id, progress=fraction, message=message))
        _update(job_id, status="done", progress=1, message="Concluído", result=result, finished_at=now())
    except EXPECTED as e:
        _update(job_id, status="failed", message=str(e), finished_at=now())
    except Exception:
        log.exception("Falha inesperada na tarefa %s", job_id)
        _update(
            job_id,
            status="failed",
            message="Erro inesperado. Veja o log do servidor.",
            finished_at=now(),
        )


def fail_interrupted() -> None:
    """Chamado na subida do servidor: o que estava rodando morreu com o processo anterior."""
    with session_scope() as session:
        session.execute(
            update(Job)
            .where(Job.status.in_(["queued", "running"]))
            .values(status="failed", message="Interrompida pelo reinício do servidor.", finished_at=now())
        )

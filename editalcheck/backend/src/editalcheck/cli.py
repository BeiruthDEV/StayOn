import time
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated

import typer
from alembic import command
from alembic.config import Config
from langgraph.checkpoint.postgres import PostgresSaver
from sqlalchemy import select

from . import services
from .agent.checklist import ChecklistAgent
from .agent.qa import QaAgent
from .config import get_settings
from .db import session_scope
from .ingest.importer import import_from_pncp, index_version
from .models import Version
from .pncp.client import PncpClient, PncpRef
from .retrieval.search import Strategy

app = typer.Typer(help="EditalCheck pela linha de comando", no_args_is_help=True)

RERANKER_REPO = "https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1/resolve/main"


def _progress(fraction: float, message: str) -> None:
    typer.echo(f"{fraction:4.0%} {message}", err=True)


@app.command()
def migrar() -> None:
    """Cria ou atualiza as tabelas."""
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    command.upgrade(config, "head")
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as saver:
        saver.setup()


@app.command()
def baixar_reranker() -> None:
    """Baixa o cross-encoder multilíngue usado na busca híbrida (cerca de 470 MB)."""
    target = get_settings().reranker_dir
    target.mkdir(parents=True, exist_ok=True)
    for remote, local in (("tokenizer.json", "tokenizer.json"), ("onnx/model.onnx", "model.onnx")):
        path = target / local
        if path.exists():
            continue
        typer.echo(f"Baixando {remote}", err=True)
        partial = path.with_suffix(".part")
        urllib.request.urlretrieve(f"{RERANKER_REPO}/{remote}", partial)  # noqa: S310
        partial.rename(path)
    typer.echo(f"Pronto em {target}")


@app.command()
def procurar(
    termo: str,
    dias: Annotated[int, typer.Option(help="Publicados nos últimos N dias")] = 7,
    uf: Annotated[str | None, typer.Option()] = None,
    paginas: Annotated[int, typer.Option(help="Páginas de 50 itens a ler no PNCP")] = 5,
) -> None:
    """Procura pregões eletrônicos no PNCP pelo objeto."""
    client, today, words = PncpClient(), date.today(), termo.lower().split()
    for page in range(1, paginas + 1):
        result = client.published(today - timedelta(days=dias), today, state=uf, page=page)
        for n in result["data"]:
            if all(w in (n.get("objetoCompra") or "").lower() for w in words):
                typer.echo(f"{n['numeroControlePNCP']}  {n['objetoCompra'][:120]}")
        if page >= result.get("totalPaginas", 0):
            break


@app.command()
def importar(referencia: str) -> None:
    """Importa um edital pelo número de controle do PNCP ou pelo link do portal."""
    with session_scope() as session:
        r = import_from_pncp(session, PncpRef.parse(referencia), progress=_progress)
    state = "nova" if r.created else "sem mudança"
    typer.echo(f"Edital {r.notice_id}, versão {r.version_number} ({state})")


@app.command()
def perguntar(edital: str, pergunta: str, estrategia: Strategy = Strategy.HYBRID) -> None:
    """Faz uma pergunta sobre um edital importado."""
    with session_scope() as session:
        version = services.latest_version(services.find_notice(session, edital))
        a = QaAgent(session).ask(version.id, pergunta, estrategia)
    typer.echo(a.answer if a.found else f"Não encontrado no edital ({a.reason}).")
    for c in a.citations:
        typer.echo(f"  {c['document_title']}, p. {c['page']}: “{c['quote']}”")
    for w in a.warnings:
        typer.echo(f"  Aviso: {w}")


@app.command()
def checklist(edital: str) -> None:
    """Gera o checklist em rascunho. A aprovação é feita por uma pessoa, na interface."""
    with session_scope() as session:
        version_id = services.latest_version(services.find_notice(session, edital)).id
    started = time.perf_counter()
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as saver:
        checklist_id = ChecklistAgent(saver, progress=_progress).generate(version_id)
    with session_scope() as session:
        found = services.latest_checklist(session, version_id)
        version = session.get_one(Version, version_id)
        typer.echo(services.checklist_markdown(version.notice, version, found))
    typer.echo(f"Checklist {checklist_id} em {time.perf_counter() - started:.0f} s", err=True)


@app.command()
def reindexar() -> None:
    """Refaz os trechos e embeddings de tudo, por exemplo depois de trocar de modelo."""
    with session_scope() as session:
        ids = list(session.scalars(select(Version.id)))
    for i, version_id in enumerate(ids, 1):
        with session_scope() as session:
            n = index_version(session, session.get_one(Version, version_id))
        typer.echo(f"{i}/{len(ids)}: {n} trechos")


if __name__ == "__main__":
    app()

import asyncio
import json
from datetime import UTC, datetime

import pytest
from mcp import Client

from editalcheck.ingest.importer import SourceFile, store_version
from editalcheck.mcp_server import server

from .conftest import EDITAL_V2, make_pdf


def call(name, **args):
    async def run():
        async with Client(server) as client:
            return await client.call_tool(name, args)

    r = asyncio.run(run())
    if r.is_error:
        return r
    content = r.structured_content
    return content.get("result", content) if content is not None else json.loads(r.content[0].text)


def test_only_read_only_tools_are_exposed():
    async def run():
        async with Client(server) as client:
            return (await client.list_tools()).tools

    tools = asyncio.run(run())
    assert {t.name for t in tools} == {
        "listar_editais",
        "buscar_evidencias",
        "recuperar_prazos",
        "obter_checklist",
        "comparar_versoes",
    }
    assert all(t.annotations.read_only_hint and t.description for t in tools)


@pytest.mark.db
def test_search_evidence_returns_page_and_literal_text(notice):
    (first, *_) = call("buscar_evidencias", edital=str(notice.id), consulta="atestado de capacidade técnica")
    assert first["paginas"] == [2, 2] and "50% (cinquenta por cento)" in first["trecho"]


@pytest.mark.db
def test_deadlines_come_with_citation(notice):
    found = {p["tipo"]: p for p in call("recuperar_prazos", edital=str(notice.id))["prazos"]}
    assert found["Impugnação do edital"]["valor"] == "3 (três) dias úteis"
    assert found["Impugnação do edital"]["citacao"]["pagina"] == 1


@pytest.mark.db
def test_compare_versions(db, notice):
    assert "Não há o que comparar" in call("comparar_versoes", edital=str(notice.id))["mensagem"]
    store_version(db, notice, [SourceFile(make_pdf(EDITAL_V2), "edital.pdf", "Edital")])
    db.commit()
    r = call("comparar_versoes", edital=str(notice.id))
    assert r["versoes"] == [1, 2] and r["alteracoes"][0]["tipo"] == "alterada"


@pytest.mark.db
def test_checklist_not_generated_yet(notice):
    assert call("obter_checklist", edital=str(notice.id))["situacao"] == "nao_gerado"
    assert call("listar_editais", termo="notebook")[0]["id"] == str(notice.id)


@pytest.mark.db
def test_unknown_notice_is_an_error_the_agent_can_read(db):
    r = call("recuperar_prazos", edital="00394460005887-1-000021/2026")
    assert r.is_error and "não encontrado" in r.content[0].text


@pytest.mark.db
def test_closing_time_is_given_in_brasilia_time(db, notice):
    notice.proposals_close_at = datetime(2027, 1, 8, 11, 55, tzinfo=UTC)
    db.commit()
    assert call("listar_editais")[0]["encerramento"] == "2027-01-08T08:55:00-03:00"

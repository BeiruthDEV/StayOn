from datetime import date

import httpx
import pytest

from editalcheck.config import get_settings
from editalcheck.pncp.client import PncpClient, PncpError, PncpRef

REF = PncpRef("00394460005887", 2026, 21)


def client(handler) -> PncpClient:
    return PncpClient(httpx.Client(transport=httpx.MockTransport(handler)), retries=3, backoff_s=0)


@pytest.mark.parametrize(
    "value",
    [
        "00394460005887-1-000021/2026",
        "https://pncp.gov.br/app/editais/00394460005887/2026/21",
        " https://pncp.gov.br/app/editais/00394460005887/2026/000021?pagina=1 ",
    ],
)
def test_reference_accepts_control_number_and_portal_link(value):
    assert PncpRef.parse(value) == REF


@pytest.mark.parametrize(
    "value", ["", "123", "00394460005887-2-000021/2026", "https://exemplo.com/editais/1"]
)
def test_reference_rejects_anything_else(value):
    with pytest.raises(ValueError):
        PncpRef.parse(value)


def test_published_builds_the_documented_query():
    seen = {}

    def handler(request):
        seen.update(path=request.url.path, **request.url.params)
        return httpx.Response(200, json={"data": [], "totalPaginas": 0})

    client(handler).published(date(2026, 3, 1), date(2026, 3, 9), state="SP")
    assert seen["path"] == "/api/consulta/v1/contratacoes/publicacao"
    assert (seen["dataInicial"], seen["dataFinal"]) == ("20260301", "20260309")
    assert (seen["codigoModalidadeContratacao"], seen["uf"]) == ("6", "SP")


def test_no_content_means_no_results():
    assert client(lambda r: httpx.Response(204)).published(date(2026, 1, 1), date(2026, 1, 2))["data"] == []


def test_retries_temporary_failures_then_succeeds():
    answers = [httpx.Response(503), httpx.Response(429), httpx.Response(200, json={"objetoCompra": "x"})]
    assert client(lambda r: answers.pop(0)).notice(REF) == {"objetoCompra": "x"}


def test_gives_up_with_a_readable_error():
    with pytest.raises(PncpError, match="indisponível"):
        client(lambda r: httpx.Response(500)).notice(REF)


def test_client_error_is_not_retried():
    calls = []

    def handler(request):
        calls.append(1)
        return httpx.Response(404, text="não existe")

    with pytest.raises(PncpError, match="404"):
        client(handler).notice(REF)
    assert len(calls) == 1


def test_download_stops_at_the_size_limit(monkeypatch):
    monkeypatch.setattr(get_settings(), "max_download_mb", 0)
    with pytest.raises(PncpError, match="limite"):
        client(lambda r: httpx.Response(200, content=b"x" * 10)).download(REF, 1)


def test_download_does_not_follow_redirects_to_other_hosts():
    def handler(request):
        assert request.url.host == "pncp.gov.br"
        return httpx.Response(302, headers={"location": "http://169.254.169.254/"})

    with pytest.raises(PncpError, match="302"):
        client(handler).download(REF, 1)


def test_download_cleans_the_filename():
    headers = {"content-disposition": 'attachment; filename="../../etc/edital 1.pdf"'}
    _, name = client(lambda r: httpx.Response(200, content=b"x", headers=headers)).download(REF, 1)
    assert name == "edital 1.pdf"

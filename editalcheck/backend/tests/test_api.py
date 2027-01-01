import time

import pytest
from fastapi.testclient import TestClient

from editalcheck.api.main import app
from editalcheck.pncp.client import PncpClient

from .conftest import EDITAL_V1, EDITAL_V2, make_pdf

pytestmark = pytest.mark.db


@pytest.fixture
def api(db):
    with TestClient(app) as client:
        yield client


def wait(api, response):
    assert response.status_code == 202, response.text
    for _ in range(200):
        job = api.get(f"/api/jobs/{response.json()['job_id']}").json()
        if job["status"] in ("done", "failed"):
            return job
        time.sleep(0.02)
    raise AssertionError("a tarefa não terminou")


def upload(api, pages, **data):
    files = [("files", ("edital.pdf", make_pdf(pages), "application/pdf"))]
    job = wait(api, api.post("/api/notices/upload", data={"subject": "Notebooks", **data}, files=files))
    assert job["status"] == "done", job
    return job["result"]


def one_item_per_topic(llm):
    def reply(system, user):
        if "Tema: Qualificação técnica" not in user:
            return {"exigencias": []}
        return {
            "exigencias": [
                {
                    "titulo": "Atestado de capacidade técnica de 50%",
                    "evidencias": [llm.segment(user, "3.4.")],
                    "obrigatorio": True,
                }
            ]
        }

    llm.reply = reply


def test_full_flow_from_upload_to_outdated_checklist(api, llm):
    one_item_per_topic(llm)
    first = upload(api, EDITAL_V1)
    notice = api.get(f"/api/notices/{first['notice_id']}").json()
    version = notice["versions"][0]

    assert wait(api, api.post(f"/api/versions/{version['id']}/checklist"))["status"] == "done"
    checklist = api.get(f"/api/versions/{version['id']}/checklist").json()
    (item,) = checklist["requirements"]

    cite = item["citations"][0]
    base = f"/api/documents/{cite['document_id']}/pages/{cite['page']}"
    assert api.get(f"{base}/image").headers["content-type"] == "image/webp"
    assert api.get(f"{base}/highlight", params={"start": cite["start"], "end": cite["end"]}).json()["rects"]

    approve = f"/api/checklists/{checklist['id']}/approve"
    blocked = api.post(approve, json={"actor": "Ana Lima"})
    assert blocked.status_code == 409 and "sem decisão" in blocked.json()["detail"]

    patch = {"actor": "Ana Lima", "status": "accepted"}
    assert api.patch(f"/api/requirements/{item['id']}", json=patch).status_code == 200
    approved = api.post(approve, json={"actor": "Ana Lima"}).json()
    assert (approved["status"], approved["approved_by"]) == ("approved", "Ana Lima")
    assert api.patch(f"/api/requirements/{item['id']}", json=patch).status_code == 409
    actions = [e["action"] for e in api.get(f"/api/checklists/{checklist['id']}/events").json()]
    assert actions == ["approved", "accepted"]

    exported = api.get(f"/api/checklists/{checklist['id']}/export.md").text
    assert "Aprovado por Ana Lima" in exported and "Edital.pdf" not in exported
    assert "p. 2" in exported and "não declara a empresa habilitada" in exported

    second = upload(api, EDITAL_V2, notice_id=first["notice_id"])
    assert second == {"notice_id": first["notice_id"], "version": 2, "created": True}
    versions = api.get(f"/api/notices/{first['notice_id']}").json()["versions"]
    ids = {"before": versions[0]["id"], "after": versions[1]["id"]}
    diff = api.get(f"/api/notices/{first['notice_id']}/diff", params=ids).json()
    assert {c["kind"] for c in diff["changes"]} == {"changed", "added"}
    (broken,) = diff["broken_citations"]
    assert broken["title"] == "Atestado de capacidade técnica de 50%"


def test_same_files_do_not_create_another_version(api, llm):
    first = upload(api, EDITAL_V1)
    assert upload(api, EDITAL_V1, notice_id=first["notice_id"])["created"] is False


def test_import_from_pncp(api, llm, monkeypatch):
    meta = {
        "objetoCompra": "Aquisição de notebooks",
        "orgaoEntidade": {"razaoSocial": "MUNICÍPIO DE EXEMPLO"},
        "unidadeOrgao": {"ufSigla": "SP", "municipioNome": "Exemplo"},
        "dataEncerramentoProposta": "2026-03-20T09:00:00",
    }
    files = [
        {"sequencialDocumento": 1, "titulo": "Edital", "statusAtivo": True},
        {"sequencialDocumento": 2, "titulo": "Antigo", "statusAtivo": False},
    ]
    monkeypatch.setattr(PncpClient, "notice", lambda self, ref: meta)
    monkeypatch.setattr(PncpClient, "files", lambda self, ref: files)
    monkeypatch.setattr(PncpClient, "download", lambda self, ref, n: (make_pdf(EDITAL_V1), f"{n}.pdf"))
    body = {"reference": "00394460005887-1-000021/2026"}
    job = wait(api, api.post("/api/notices/import", json=body))
    notice = api.get(f"/api/notices/{job['result']['notice_id']}").json()
    assert notice["buyer_name"] == "MUNICÍPIO DE EXEMPLO"
    assert [d["title"] for d in notice["versions"][0]["documents"]] == ["Edital"]

    deadlines = api.get(f"/api/notices/{notice['id']}/deadlines").json()
    official = next(d for d in deadlines["items"] if d["kind"] == "encerramento_propostas")
    assert official["value"] == "20/03/2026 09:00"
    assert "15/03/2026" in deadlines["warnings"][0]


def test_import_refuses_an_invalid_reference(api):
    assert api.post("/api/notices/import", json={"reference": "qualquer coisa"}).status_code == 422


def test_failed_job_explains_why(api, llm):
    files = [("files", ("virus.exe", b"MZ", "application/octet-stream"))]
    job = wait(api, api.post("/api/notices/upload", data={"subject": "Notebooks"}, files=files))
    assert job["status"] == "failed" and "Formato não suportado" in job["message"]


def test_ask_returns_the_abstention_reason_without_the_raw_model_output(api, llm):
    notice = upload(api, EDITAL_V1)["notice_id"]
    body = api.post(f"/api/notices/{notice}/ask", json={"question": "Exige visita técnica?"}).json()
    assert body["found"] is False and body["reason"] == "modelo_nao_encontrou" and "raw" not in body


def test_requirement_patch_refuses_unknown_fields(api, llm):
    one_item_per_topic(llm)
    notice = upload(api, EDITAL_V1)["notice_id"]
    version = api.get(f"/api/notices/{notice}").json()["versions"][0]["id"]
    wait(api, api.post(f"/api/versions/{version}/checklist"))
    item = api.get(f"/api/versions/{version}/checklist").json()["requirements"][0]["id"]
    for bad in ({"citations": []}, {"category": "inventada"}, {"status": "approved"}, {"title": None}):
        assert api.patch(f"/api/requirements/{item}", json={"actor": "Ana", **bad}).status_code == 422


def test_csv_export_neutralizes_formulas(api, llm):
    one_item_per_topic(llm)
    notice = upload(api, EDITAL_V1)["notice_id"]
    version = api.get(f"/api/notices/{notice}").json()["versions"][0]["id"]
    wait(api, api.post(f"/api/versions/{version}/checklist"))
    checklist = api.get(f"/api/versions/{version}/checklist").json()
    item = checklist["requirements"][0]["id"]
    api.patch(f"/api/requirements/{item}", json={"actor": "Ana", "note": '=HYPERLINK("http://x")'})
    assert "'=HYPERLINK" in api.get(f"/api/checklists/{checklist['id']}/export.csv").text


@pytest.mark.parametrize("path", ["notices", "versions", "documents"])
def test_missing_things_are_404(api, path):
    suffix = {"notices": "", "versions": "/checklist", "documents": "/pages/1"}[path]
    method = api.post if path == "versions" else api.get
    assert method(f"/api/{path}/00000000-0000-0000-0000-000000000000{suffix}").status_code == 404


def test_health_reports_missing_reranker(api, llm):
    body = api.get("/api/health").json()
    assert body["ollama"] is True and body["reranker"] is False and body["models"]["llm"]["ready"]

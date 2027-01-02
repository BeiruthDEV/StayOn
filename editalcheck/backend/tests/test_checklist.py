import uuid

import pytest
from langgraph.checkpoint.postgres import PostgresSaver

from editalcheck.agent.categories import BY_KEY
from editalcheck.agent.checklist import CONDITION, ChecklistAgent, consolidate
from editalcheck.agent.evidence import Evidence, EvidencePack, realign
from editalcheck.config import get_settings
from editalcheck.db import session_scope
from editalcheck.llm import LlmError, Ollama
from editalcheck.models import Checklist, ReviewEvent
from editalcheck.review import service as review

pytestmark = pytest.mark.db
TOPICS = [BY_KEY["qualificacao_tecnica"], BY_KEY["economico_financeira"]]


def scripted(llm):
    def reply(system, user):
        if "Tema: Qualificação técnica" in user:
            items = [
                ("Atestado de no mínimo 50% do quantitativo", "3.4."),
                ("Registro no conselho de classe", None),
            ]
        else:
            items = [("Certidão negativa de falência", "3.3.")]
        return {
            "exigencias": [
                {"titulo": t, "evidencias": [llm.segment(user, n)] if n else [999], "obrigatorio": True}
                for t, n in items
            ]
        }

    llm.reply = reply


@pytest.fixture
def saver(database):
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as s:
        yield s


@pytest.fixture
def checklist_id(db, notice, llm, saver):
    scripted(llm)
    return ChecklistAgent(saver, categories=TOPICS).generate(notice.versions[0].id)


def load(checklist_id) -> tuple[Checklist, list]:
    with session_scope() as s:
        c = s.get_one(Checklist, checklist_id)
        return c, list(c.requirements)


def decide(checklist_id, status="accepted"):
    for r in load(checklist_id)[1]:
        with session_scope() as s:
            review.update_requirement(s, r.id, "Ana Lima", {"status": status})


def test_draft_has_citations_and_reports_what_was_dropped(checklist_id):
    checklist, items = load(checklist_id)
    assert checklist.status == "in_review"
    assert [r.title for r in items] == [
        "Certidão negativa de falência",
        "Atestado de no mínimo 50% do quantitativo",
    ]
    assert all(r.status == "pending" and r.citations[0]["page"] == 2 for r in items)
    trace = {t["category"]: t for t in checklist.trace["categories"]}
    assert trace["qualificacao_tecnica"]["unsupported"] == ["Registro no conselho de classe"]


def extract_one(llm, saver, notice, title, pointed):
    llm.reply = lambda system, user: {
        "exigencias": [{"titulo": title, "evidencias": [llm.segment(user, pointed)], "obrigatorio": True}]
    }
    agent = ChecklistAgent(saver, categories=[BY_KEY["qualificacao_tecnica"]])
    return load(agent.generate(notice.versions[0].id))


def test_citation_pointing_to_the_neighbour_clause_is_corrected(db, notice, llm, saver):
    title = "Atestado de no mínimo 50% do quantitativo licitado"
    _, (item,) = extract_one(llm, saver, notice, title, "3.3.")
    assert item.title == title and item.flags == ["citacao_corrigida"]
    assert "50% (cinquenta por cento)" in item.citations[0]["quote"]


def test_title_in_another_alphabet_becomes_the_literal_clause(db, notice, llm, saver):
    _, (item,) = extract_one(llm, saver, notice, "Atestado de no mínimo 50% do quantitativo 合同", "3.4.")
    assert item.flags == ["titulo_literal"]
    assert item.title in item.citations[0]["quote"] and not item.title.startswith("3.4")


def test_requirement_with_a_number_no_clause_has_is_dropped(db, notice, llm, saver):
    checklist, items = extract_one(llm, saver, notice, "Atestado de no mínimo 87% do quantitativo", "3.4.")
    assert items == [] and checklist.trace["categories"][0]["dropped"] == 1


def test_graph_waits_for_a_person_and_survives_a_restart(checklist_id):
    with PostgresSaver.from_conn_string(get_settings().psycopg_url) as another:
        agent = ChecklistAgent(another)
        assert agent.waiting_for_review(checklist_id)
        decide(checklist_id)
        agent.resume_with_approval(checklist_id, "Ana Lima")
        assert not agent.waiting_for_review(checklist_id)
    checklist, _ = load(checklist_id)
    assert (checklist.status, checklist.approved_by) == ("approved", "Ana Lima")


def test_pending_item_blocks_approval_and_the_graph_keeps_waiting(checklist_id, saver):
    agent = ChecklistAgent(saver)
    with pytest.raises(review.ReviewError, match="2 exigência"):
        agent.resume_with_approval(checklist_id, "Ana Lima")
    assert load(checklist_id)[0].status == "in_review"
    decide(checklist_id)
    agent.resume_with_approval(checklist_id, "Ana Lima")
    assert load(checklist_id)[0].status == "approved"


def test_rejecting_everything_leaves_nothing_to_approve(db, checklist_id):
    decide(checklist_id, "rejected")
    with pytest.raises(review.ReviewError, match="Nenhuma"):
        review.approve(db, checklist_id, "Ana Lima")


def test_approved_checklist_is_frozen(db, checklist_id):
    decide(checklist_id)
    review.approve(db, checklist_id, "Ana Lima")
    db.commit()
    item = load(checklist_id)[1][0]
    with pytest.raises(review.ReviewError, match="não pode ser alterado"):
        review.update_requirement(db, item.id, "Ana Lima", {"title": "Outro"})


def test_every_decision_is_audited_with_before_and_after(db, checklist_id):
    item = load(checklist_id)[1][0]
    review.update_requirement(
        db, item.id, "Ana Lima", {"title": "Certidão de falência", "status": "accepted"}
    )
    review.update_requirement(db, item.id, "Ana Lima", {"status": "accepted"})
    db.flush()
    (event,) = db.query(ReviewEvent).all()
    assert event.actor == "Ana Lima" and event.action == "accepted"
    assert event.before["title"] == "Certidão negativa de falência"
    assert event.after["title"] == "Certidão de falência"


def test_review_needs_a_name(db, checklist_id):
    with pytest.raises(review.ReviewError, match="nome"):
        review.update_requirement(db, load(checklist_id)[1][0].id, " ", {"status": "accepted"})


def test_person_can_add_what_the_model_missed_but_must_show_the_quote(db, notice, checklist_id):
    document = notice.versions[0].documents[0]
    args = {"category": "fiscal_trabalhista", "title": "Regularidade do FGTS", "document_id": document.id}
    with pytest.raises(review.ReviewError, match="não foi encontrado"):
        review.add_requirement(db, checklist_id, "Ana Lima", page=1, quote="Prova de regularidade", **args)
    r = review.add_requirement(
        db,
        checklist_id,
        "Ana Lima",
        page=2,
        quote="PROVA DE REGULARIDADE perante o\nfundo de garantia",
        **args,
    )
    assert r.origin == "human" and r.citations[0]["quote"].startswith("Prova de regularidade")


def test_category_failure_is_reported_and_does_not_stop_the_others(db, notice, llm, saver, monkeypatch):
    scripted(llm)
    original = Ollama.chat_json

    def flaky(self, system, user, schema, max_tokens=700):
        if "Tema: Qualificação técnica" in user:
            raise LlmError("resposta cortada")
        return original(self, system, user, schema, max_tokens)

    monkeypatch.setattr(Ollama, "chat_json", flaky)
    checklist, items = load(ChecklistAgent(saver, categories=TOPICS).generate(notice.versions[0].id))
    assert [r.category for r in items] == ["economico_financeira"]
    errors = [t.get("error") for t in checklist.trace["categories"]]
    assert errors == ["resposta cortada", None]


def test_repeated_requirement_is_merged_with_both_citations():
    def draft(page, title="Atestado de capacidade técnica", category="qualificacao_tecnica"):
        cite = {"document_id": "d", "page": page, "start": 0, "end": 5, "quote": "x"}
        return {
            "category": category,
            "title": title,
            "mandatory": page == 9,
            "citations": [cite],
            "flags": [],
        }

    (merged,) = consolidate([draft(2), draft(9, "Atestado de Capacidade Técnica")])
    assert [c["page"] for c in merged["citations"]] == [2, 9] and merged["mandatory"]
    assert len(consolidate([draft(2), draft(2, "Certidão de falência")])) == 2


def pack_of(*quotes):
    items = {
        i: Evidence(i, uuid.uuid4(), "Edital", True, 1, i * 100, i * 100 + 50, q, 1)
        for i, q in enumerate(quotes, 1)
    }
    return EvidencePack("", items)


def test_condition_must_be_written_in_the_clause():
    assert not CONDITION.search("Declaração de que não emprega menores de 18 anos em trabalho noturno;")
    assert CONDITION.search("No caso de sociedade simples: inscrição do ato constitutivo.")
    assert CONDITION.search("Caso o licitante não atinja os índices, deverá demonstrar capital mínimo.")


def test_clearly_better_clause_replaces_a_similar_neighbour():
    pack = pack_of(
        "4.3. Será admitido o somatório de atestados para os quantitativos mínimos.",
        "4.4. Na participação em consórcio, será admitido o somatório dos quantitativos.",
    )
    title = "Somatório de quantitativos permitido para consórcios"
    assert realign(title, [pack.items[1]], pack) == [pack.items[2]]


def test_second_citation_stays_only_if_it_says_the_requirement():
    pack = pack_of(
        "6.12. Apresentar catálogo do fabricante das câmeras.",
        "7.1.2. Apresentar catálogo ou folder do fabricante das câmeras.",
        "7.1.3. Apresentar certidão negativa.",
    )
    title, one, two, other = "Apresentar catálogo do fabricante das câmeras", *pack.items.values()
    assert realign(title, [one, two], pack) == [one, two]
    assert realign(title, [one, other], pack) == [one]


def test_unknown_requirement(db):
    with pytest.raises(LookupError):
        review.update_requirement(db, uuid.uuid4(), "Ana Lima", {"status": "accepted"})

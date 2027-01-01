import hashlib
import io
import math
import os
import re

import psycopg
import pytest

TEST_URL = os.environ.get(
    "EDITALCHECK_TEST_DATABASE_URL",
    "postgresql+psycopg://editalcheck:editalcheck@localhost:5433/editalcheck_test",
)
os.environ["EDITALCHECK_DATABASE_URL"] = TEST_URL
os.environ["EDITALCHECK_RERANKER_DIR"] = "/inexistente"

from editalcheck.config import get_settings  # noqa: E402
from editalcheck.llm import LlmResult, Ollama  # noqa: E402

DIM = 256

EDITAL_V1 = [
    """PREFEITURA MUNICIPAL DE EXEMPLO
EDITAL DE PREGÃO ELETRÔNICO Nº 12/2026
1. DO OBJETO
1.1. Aquisição de 200 (duzentos) notebooks com garantia on-site para a Secretaria de Educação.
2. DA PARTICIPAÇÃO
2.1. Data da sessão pública: 15/03/2026 às 09h00 (horário de Brasília).
2.2. Qualquer pessoa poderá impugnar este edital até 3 (três) dias úteis antes da abertura do certame.""",
    """PREFEITURA MUNICIPAL DE EXEMPLO
3. DA HABILITAÇÃO
3.1. Habilitação jurídica: ato constitutivo, estatuto ou contrato social em vigor.
3.2. Prova de regularidade perante o Fundo de Garantia do Tempo de Serviço (FGTS).
3.3. Certidão negativa de falência expedida pelo distribuidor da sede do licitante.
3.4. Atestado de capacidade técnica que comprove o fornecimento de, no mínimo, 50% (cinquenta por cento)
do quantitativo licitado.""",
    """PREFEITURA MUNICIPAL DE EXEMPLO
ANEXO I - TERMO DE REFERÊNCIA
1. DA ENTREGA
1.1. O prazo de entrega dos bens é de 30 (trinta) dias corridos, contados da ordem de fornecimento.
1.2. Os equipamentos terão garantia do fabricante de 36 (trinta e seis) meses, com atendimento on-site.
2. DO PAGAMENTO
2.1. O pagamento será efetuado no prazo de até 30 (trinta) dias após o recebimento definitivo.""",
    """PREFEITURA MUNICIPAL DE EXEMPLO
3. DAS SANÇÕES
3.1. O atraso injustificado sujeitará a contratada à multa de 0,5% por dia sobre o valor da parcela.""",
]
EDITAL_V2 = [
    EDITAL_V1[0].replace("15/03/2026", "29/03/2026"),
    EDITAL_V1[1].replace("50% (cinquenta por cento)", "30% (trinta por cento)"),
    EDITAL_V1[2].replace(
        "2.1. O pagamento", "1.3. A entrega será agendada com o almoxarifado.\n2.1. O pagamento"
    ),
    EDITAL_V1[3],
]


def make_pdf(pages: list[str]) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4, invariant=1)
    for text in pages:
        y = 790
        for line in text.split("\n"):
            c.setFont("Helvetica", 9)
            c.drawString(50, y, line)
            y -= 16
        c.showPage()
    c.save()
    return buf.getvalue()


def fake_embedding(text: str) -> list[float]:
    """Saco de palavras com hash: textos com palavras em comum ficam próximos, sem precisar de modelo."""
    v = [0.0] * DIM
    for w in re.findall(r"[a-zà-ÿ]{4,}", text.lower()):
        v[int(hashlib.md5(w[:6].encode(), usedforsecurity=False).hexdigest(), 16) % DIM] += 1
    norm = math.sqrt(sum(x * x for x in v)) or 1
    return [x / norm for x in v]


class FakeLlm:
    """Troca o Ollama nos testes. `reply` recebe (system, user) e devolve o JSON do modelo."""

    def __init__(self):
        self.prompts: list[tuple[str, str]] = []
        self.reply = lambda system, user: {"encontrado": False, "evidencias": [], "resposta": ""}

    @staticmethod
    def segment(user: str, needle: str) -> int:
        line = next(ln for ln in user.split("\n") if needle in ln and ln.startswith("["))
        return int(re.match(r"\[(\d+)\]", line)[1])


@pytest.fixture
def llm(monkeypatch) -> FakeLlm:
    fake = FakeLlm()

    def chat_json(_self, system, user, schema, max_tokens=700):
        fake.prompts.append((system, user))
        return LlmResult(fake.reply(system, user), 10, 5, 0.01)

    monkeypatch.setattr(Ollama, "_embed", lambda _self, texts: [fake_embedding(t) for t in texts])
    monkeypatch.setattr(Ollama, "chat_json", chat_json)
    monkeypatch.setattr(
        Ollama, "models", lambda _self: [get_settings().llm_model, get_settings().embed_model]
    )
    return fake


@pytest.fixture(scope="session")
def database():
    plain = TEST_URL.replace("postgresql+psycopg://", "postgresql://")
    base, name = plain.rsplit("/", 1)
    if not name.endswith("_test"):
        pytest.exit("O banco de testes precisa terminar em _test: ele é apagado.", 2)
    try:
        with psycopg.connect(f"{base}/postgres", autocommit=True, connect_timeout=3) as c:
            c.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
            c.execute(f'CREATE DATABASE "{name}"')
    except psycopg.OperationalError:
        if os.environ.get("CI"):
            raise
        pytest.skip("PostgreSQL de teste fora do ar. Suba com: docker compose up -d db")
    from editalcheck.cli import migrar

    migrar()


@pytest.fixture
def db(database, tmp_path, monkeypatch):
    from sqlalchemy import text

    from editalcheck.db import session_scope

    monkeypatch.setattr(get_settings(), "storage_dir", tmp_path)
    with session_scope() as session:
        session.execute(
            text("TRUNCATE notices, jobs, checkpoints, checkpoint_writes, checkpoint_blobs CASCADE")
        )
    with session_scope() as session:
        yield session


@pytest.fixture
def notice(db, llm):
    """Edital com uma versão indexada. Os dados já estão gravados quando o teste começa."""
    from editalcheck.ingest.importer import SourceFile, store_version
    from editalcheck.models import Notice

    n = Notice(subject="Aquisição de notebooks", buyer_name="Prefeitura de Exemplo")
    store_version(db, n, [SourceFile(make_pdf(EDITAL_V1), "edital.pdf", "Edital")])
    db.commit()
    return n

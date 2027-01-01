from pathlib import Path

import pytest

from editalcheck.config import Settings
from editalcheck.retrieval.rerank import OnnxCrossEncoder

MODEL = Path(__file__).parents[1] / Settings.model_fields["reranker_dir"].default

pytestmark = pytest.mark.skipif(
    not (MODEL / "model.onnx").exists(), reason="rode `editalcheck baixar-reranker` para testar o modelo real"
)


def test_scores_the_relevant_clause_higher():
    reranker = OnnxCrossEncoder(MODEL, batch=2)
    texts = [
        "A contratada responderá pelos danos causados a terceiros.",
        "O prazo de entrega dos bens é de 30 (trinta) dias, contados da nota de empenho.",
        "O pregoeiro examinará a proposta classificada em primeiro lugar. " * 60,
    ]
    scores = reranker.score("Em quantos dias os equipamentos devem ser entregues?", texts)
    assert scores.index(max(scores)) == 1


def test_score_does_not_depend_on_the_batch():
    texts = ["Garantia de 12 meses.", "Pagamento em até 30 dias após o recebimento definitivo do objeto."]
    alone = OnnxCrossEncoder(MODEL, batch=1).score("Qual é a garantia?", texts)
    together = OnnxCrossEncoder(MODEL, batch=2).score("Qual é a garantia?", texts)
    assert together == pytest.approx(alone, abs=1e-3)

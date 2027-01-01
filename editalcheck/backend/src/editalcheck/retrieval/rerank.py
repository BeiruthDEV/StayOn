"""Cross-encoder em ONNX: lê pergunta e trecho juntos e devolve uma nota de relevância."""

from functools import lru_cache
from pathlib import Path
from typing import Protocol

from ..config import get_settings


class Reranker(Protocol):
    name: str

    def score(self, query: str, texts: list[str]) -> list[float]: ...


class OnnxCrossEncoder:
    def __init__(self, directory: Path, max_length: int = 448, batch: int = 8):
        import onnxruntime as ort
        from tokenizers import Padding, Tokenizer, Truncation

        self.name = directory.name
        self._batch = batch
        self._session = ort.InferenceSession(
            str(directory / "model.onnx"), providers=["CPUExecutionProvider"]
        )
        self._inputs = {i.name for i in self._session.get_inputs()}
        tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        # Só o trecho pode ser cortado: sem a pergunta inteira a nota não faz sentido.
        tokenizer.truncation = Truncation(max_length, "only_second")
        pad = "<pad>"
        tokenizer.padding = Padding(pad_id=tokenizer.compile().token_to_id(pad) or 0, pad_token=pad)
        self._tokenizer = tokenizer.compile()

    def score(self, query: str, texts: list[str]) -> list[float]:
        import numpy as np

        # Lotes de tamanho parecido gastam menos com preenchimento.
        order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
        scores = [0.0] * len(texts)
        for at in range(0, len(order), self._batch):
            ids = order[at : at + self._batch]
            enc = self._tokenizer.encode_batch([(query, texts[i]) for i in ids])
            feed = {
                "input_ids": np.array([e.ids for e in enc], dtype=np.int64),
                "attention_mask": np.array([e.attention_mask for e in enc], dtype=np.int64),
                "token_type_ids": np.array([e.type_ids for e in enc], dtype=np.int64),
            }
            logits = self._session.run(None, {k: v for k, v in feed.items() if k in self._inputs})[0]
            for i, value in zip(ids, logits.reshape(len(ids), -1)[:, 0], strict=True):
                scores[i] = float(value)
        return scores


@lru_cache
def get_reranker() -> Reranker | None:
    directory = get_settings().reranker_dir
    if not (directory / "model.onnx").exists() or not (directory / "tokenizer.json").exists():
        return None
    return OnnxCrossEncoder(directory)

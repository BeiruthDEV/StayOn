"""Acesso ao Ollama. Só dois usos: gerar embeddings e pedir JSON que obedece a um schema."""

import json
import time
from dataclasses import dataclass

import httpx

from .config import get_settings

# Cada família de embedding foi treinada com um formato próprio de pergunta.
QUERY_TEMPLATES = {
    "qwen3-embedding": "Instruct: Given a question about a Brazilian public tender, retrieve the clause that "
    "answers it\nQuery:{q}",
    "embeddinggemma": "task: search result | query: {q}",
}
DOCUMENT_TEMPLATES = {"embeddinggemma": "title: none | text: {t}"}


class LlmError(RuntimeError):
    pass


@dataclass
class LlmResult:
    data: dict
    prompt_tokens: int
    output_tokens: int
    seconds: float


class Ollama:
    def __init__(self, http: httpx.Client | None = None):
        s = get_settings()
        self.settings = s
        self._http = http or httpx.Client(
            base_url=s.ollama_url, timeout=httpx.Timeout(s.llm_timeout_s, connect=5)
        )

    def _post(self, path: str, body: dict) -> dict:
        try:
            r = self._http.post(path, json=body)
        except httpx.ConnectError as e:
            raise LlmError(f"Ollama não respondeu em {self.settings.ollama_url}. Ele está rodando?") from e
        except httpx.TransportError as e:
            raise LlmError(f"Falha na conversa com o Ollama: {type(e).__name__}") from e
        if r.status_code == 404:
            raise LlmError(
                f"Modelo {body.get('model')} não encontrado. Rode: ollama pull {body.get('model')}"
            )
        if r.status_code >= 400:
            raise LlmError(f"Ollama respondeu HTTP {r.status_code}: {r.text[:200]}")
        return r.json()

    def models(self) -> list[str]:
        try:
            r = self._http.get("/api/tags", timeout=5)
            r.raise_for_status()
        except httpx.HTTPError as e:
            raise LlmError("Ollama fora do ar.") from e
        return [m["name"] for m in r.json().get("models", [])]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        template = DOCUMENT_TEMPLATES.get(self.settings.embed_model.split(":")[0], "{t}")
        size = self.settings.embed_batch
        out: list[list[float]] = []
        for i in range(0, len(texts), size):
            out += self._embed([template.format(t=t) for t in texts[i : i + size]])
        return out

    def embed_query(self, text: str) -> list[float]:
        template = QUERY_TEMPLATES.get(self.settings.embed_model.split(":")[0], "{q}")
        return self._embed([template.format(q=text)])[0]

    def _embed(self, texts: list[str]) -> list[list[float]]:
        body = {"model": self.settings.embed_model, "input": texts, "truncate": True}
        return self._post("/api/embed", body)["embeddings"]

    def chat_json(self, system: str, user: str, schema: dict, max_tokens: int = 700) -> LlmResult:
        started = time.perf_counter()
        r = self._post(
            "/api/chat",
            {
                "model": self.settings.llm_model,
                "stream": False,
                "think": False,
                "format": schema,
                "options": {
                    "temperature": 0,
                    "seed": 7,
                    "num_ctx": self.settings.llm_num_ctx,
                    "num_predict": max_tokens,
                },
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            },
        )
        try:
            data = json.loads(r["message"]["content"])
        except (KeyError, json.JSONDecodeError) as e:
            raise LlmError("O modelo devolveu uma resposta cortada ou fora do formato.") from e
        return LlmResult(
            data, r.get("prompt_eval_count", 0), r.get("eval_count", 0), time.perf_counter() - started
        )

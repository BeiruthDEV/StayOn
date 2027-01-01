"""As três buscas comparadas no benchmark, sempre dentro de uma versão de um edital.

text    BM25 sobre os lexemas do PostgreSQL em português
vector  distância de cosseno no pgvector
hybrid  as duas juntas por RRF e reordenadas por um cross-encoder
"""

import enum
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field

from sqlalchemy import text
from sqlalchemy.orm import Session

from ..config import get_settings
from ..llm import Ollama
from .rerank import Reranker, get_reranker

RRF_K = 60


class Strategy(enum.StrEnum):
    TEXT = "text"
    VECTOR = "vector"
    HYBRID = "hybrid"
    HYBRID_RRF = "hybrid_rrf"  # sem reranking, para medir quanto ele contribui


@dataclass
class Hit:
    chunk_id: int
    document_id: uuid.UUID
    document_title: str
    paginated: bool
    section: str
    text: str
    page_start: int
    page_end: int
    segments: list[dict]
    score: float
    signals: dict[str, float] = field(default_factory=dict)


class StaleIndex(RuntimeError):
    """O edital foi indexado com outro modelo de embedding."""


# ts_rank ignora a raridade do termo, e compará-lo com embeddings seria bater em um espantalho.
# A frequência de documento é calculada na hora, só com os trechos da versão pesquisada.
BM25_SQL = text("""
WITH scope AS MATERIALIZED (
    SELECT id, tsv, length(text)::float AS size FROM chunks WHERE version_id = :version
),
stats AS (SELECT count(*)::float AS n, avg(size) AS avg_size FROM scope),
terms AS (SELECT lexeme FROM unnest(to_tsvector('portuguese', :query))),
hits AS (
    SELECT s.id, s.size, t.lexeme, cardinality(t.positions)::float AS tf
    FROM scope s, unnest(s.tsv) AS t JOIN terms USING (lexeme)
),
freq AS (SELECT lexeme, count(*)::float AS df FROM hits GROUP BY lexeme)
SELECT h.id, sum(
    ln(1 + (stats.n - f.df + 0.5) / (f.df + 0.5))
    * h.tf * 2.2 / (h.tf + 1.2 * (0.25 + 0.75 * h.size / stats.avg_size))
) AS score
FROM hits h JOIN freq f USING (lexeme), stats
GROUP BY h.id ORDER BY score DESC, h.id LIMIT :limit
""")

# Um edital tem algumas centenas de trechos. A varredura exata leva milissegundos e acha sempre o
# vizinho certo, enquanto um índice HNSW com filtro poderia perder resultados sem ganho de tempo.
VECTOR_SQL = text("""
WITH scope AS MATERIALIZED (
    SELECT id, embedding FROM chunks WHERE version_id = :version AND embedding IS NOT NULL
)
SELECT id, 1 - (embedding <=> CAST(:embedding AS vector)) AS score
FROM scope ORDER BY embedding <=> CAST(:embedding AS vector), id LIMIT :limit
""")

LOAD_SQL = text("""
SELECT c.id, c.document_id, d.title, d.paginated, c.section, c.text, c.page_start, c.page_end, c.segments
FROM chunks c JOIN documents d ON d.id = c.document_id WHERE c.id = ANY(:ids)
""")

INDEX_MODEL_SQL = text("SELECT embed_model FROM versions WHERE id = :version")

Ranked = list[tuple[int, float]]


def fuse(rankings: dict[str, Ranked], k: int = RRF_K) -> tuple[Ranked, dict[int, dict[str, float]]]:
    """Reciprocal Rank Fusion: usa a posição, e não a nota, porque as escalas não se comparam."""
    totals: dict[int, float] = {}
    signals: dict[int, dict[str, float]] = {}
    for name, ranking in rankings.items():
        for rank, (chunk_id, score) in enumerate(ranking, 1):
            totals[chunk_id] = totals.get(chunk_id, 0) + 1 / (k + rank)
            signals.setdefault(chunk_id, {}).update({f"{name}_rank": rank, f"{name}_score": score})
    return sorted(totals.items(), key=lambda x: (-x[1], x[0])), signals


class Searcher:
    def __init__(
        self,
        session: Session,
        llm: Ollama | None = None,
        reranker: Callable[[], Reranker | None] = get_reranker,
    ):
        self._session = session
        self._llm = llm or Ollama()
        self._reranker = reranker
        self._settings = get_settings()

    def search(
        self, version_id: uuid.UUID, query: str, strategy: Strategy = Strategy.HYBRID, k: int | None = None
    ) -> list[Hit]:
        k = k or self._settings.top_k
        query = query.strip()
        if not query:
            return []
        if strategy is Strategy.TEXT:
            return self._load(self._text(version_id, query, k), {})
        if strategy is Strategy.VECTOR:
            return self._load(self._vector(version_id, query, k), {})

        n = self._settings.candidates
        fused, signals = fuse(
            {"text": self._text(version_id, query, n), "vector": self._vector(version_id, query, n)}
        )
        reranker = self._reranker() if strategy is Strategy.HYBRID else None
        if reranker is None:
            return self._load(fused[:k], signals)

        pool = self._load(fused[: max(k, self._settings.rerank_candidates)], signals)
        scores = reranker.score(query, [f"{h.section}\n{h.text}" for h in pool])
        for hit, score in zip(pool, scores, strict=True):
            hit.signals["rrf"], hit.signals["rerank"] = hit.score, score
            hit.score = score
        return sorted(pool, key=lambda h: -h.score)[:k]

    def _text(self, version_id: uuid.UUID, query: str, limit: int) -> Ranked:
        rows = self._session.execute(BM25_SQL, {"version": version_id, "query": query, "limit": limit})
        return [(r.id, float(r.score)) for r in rows]

    def _vector(self, version_id: uuid.UUID, query: str, limit: int) -> Ranked:
        indexed_with = self._session.scalar(INDEX_MODEL_SQL, {"version": version_id})
        if indexed_with != self._settings.embed_model:
            raise StaleIndex(
                f"Edital indexado com {indexed_with or 'nenhum modelo'}, mas a configuração pede "
                f"{self._settings.embed_model}. Rode: editalcheck reindexar"
            )
        embedding = self._llm.embed_query(query)
        rows = self._session.execute(
            VECTOR_SQL, {"version": version_id, "embedding": str(embedding), "limit": limit}
        )
        return [(r.id, float(r.score)) for r in rows]

    def _load(self, ranked: Ranked, signals: dict[int, dict[str, float]]) -> list[Hit]:
        if not ranked:
            return []
        rows = {r.id: r for r in self._session.execute(LOAD_SQL, {"ids": [i for i, _ in ranked]})}
        return [
            Hit(
                chunk_id=i,
                document_id=rows[i].document_id,
                document_title=rows[i].title,
                paginated=rows[i].paginated,
                section=rows[i].section,
                text=rows[i].text,
                page_start=rows[i].page_start,
                page_end=rows[i].page_end,
                segments=rows[i].segments,
                score=score,
                signals=dict(signals.get(i, {})),
            )
            for i, score in ranked
        ]

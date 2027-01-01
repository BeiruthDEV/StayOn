from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="EDITALCHECK_", env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://editalcheck:editalcheck@localhost:5433/editalcheck"
    storage_dir: Path = Path("storage")

    pncp_base_url: str = "https://pncp.gov.br"
    pncp_timeout_s: float = 60
    max_download_mb: int = 80

    ollama_url: str = "http://localhost:11434"
    llm_model: str = "qwen3.5:4b"
    llm_num_ctx: int = 6144
    llm_timeout_s: float = 900
    embed_model: str = "granite-embedding:278m"
    embed_batch: int = 16

    # Cross-encoder em ONNX. Sem o arquivo, a busca híbrida roda só com RRF e avisa isso na resposta.
    reranker_dir: Path = Path("models/mmarco-mMiniLMv2-L12-H384-v1")

    candidates: int = 30
    rerank_candidates: int = 20
    top_k: int = 5

    ocr_enabled: bool = True
    cors_origins: list[str] = ["http://localhost:3000"]
    benchmark_dir: Path = Path("../benchmark/results")

    @property
    def psycopg_url(self) -> str:
        """URL no formato do psycopg puro, usada pelo checkpointer do LangGraph."""
        return self.database_url.replace("postgresql+psycopg://", "postgresql://", 1)


@lru_cache
def get_settings() -> Settings:
    return Settings()

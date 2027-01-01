"""Cliente das APIs públicas do PNCP (consulta e arquivos). Nenhuma chamada exige login."""

import re
import time
from dataclasses import dataclass
from datetime import date
from typing import Any
from urllib.parse import urlparse

import httpx

from ..config import get_settings

CONTROL_NUMBER = re.compile(r"(\d{14})-1-(\d{1,6})/(\d{4})")
PORTAL_PATH = re.compile(r"/app/editais/(\d{14})/(\d{4})/(\d{1,6})")
RETRY_STATUS = {429, 500, 502, 503, 504}


class PncpError(RuntimeError):
    pass


@dataclass(frozen=True)
class PncpRef:
    cnpj: str
    year: int
    sequence: int

    @property
    def control_number(self) -> str:
        return f"{self.cnpj}-1-{self.sequence:06d}/{self.year}"

    @property
    def portal_url(self) -> str:
        return f"https://pncp.gov.br/app/editais/{self.cnpj}/{self.year}/{self.sequence}"

    @classmethod
    def parse(cls, value: str) -> "PncpRef":
        """Aceita o número de controle (CNPJ-1-000123/2026) ou o link da página do edital."""
        value = value.strip()
        if m := CONTROL_NUMBER.fullmatch(value):
            return cls(m[1], int(m[3]), int(m[2]))
        if m := PORTAL_PATH.search(urlparse(value).path):
            return cls(m[1], int(m[2]), int(m[3]))
        raise ValueError("Informe o número de controle do PNCP ou o link do edital no portal.")


class PncpClient:
    def __init__(self, http: httpx.Client | None = None, retries: int = 4, backoff_s: float = 1.5):
        s = get_settings()
        self._base = s.pncp_base_url.rstrip("/")
        self._host = urlparse(self._base).hostname
        self._max_bytes = s.max_download_mb * 1024 * 1024
        self._retries, self._backoff = retries, backoff_s
        self._http = http or httpx.Client(
            timeout=s.pncp_timeout_s, follow_redirects=False, headers={"User-Agent": "editalcheck/0.1"}
        )

    def _request(self, path: str, params: dict[str, Any] | None = None) -> httpx.Response:
        last = "sem resposta"
        for attempt in range(self._retries):
            if attempt:
                time.sleep(self._backoff * 2 ** (attempt - 1))
            try:
                r = self._http.get(self._base + path, params=params)
            except httpx.TransportError as e:
                last = type(e).__name__
                continue
            if r.status_code in RETRY_STATUS:
                last = f"HTTP {r.status_code}"
                continue
            if r.status_code >= 400:
                raise PncpError(f"PNCP respondeu HTTP {r.status_code} em {path}: {r.text[:200]}")
            return r
        raise PncpError(f"PNCP indisponível em {path} após {self._retries} tentativas ({last}).")

    def _page(self, path: str, params: dict[str, Any]) -> dict:
        r = self._request(path, {k: v for k, v in params.items() if v is not None})
        # A consulta devolve 204, sem corpo, quando o filtro não encontra nada.
        return r.json() if r.status_code != 204 and r.content else {"data": [], "totalPaginas": 0}

    def published(
        self,
        start: date,
        end: date,
        modality: int = 6,
        state: str | None = None,
        page: int = 1,
        size: int = 50,
    ) -> dict:
        """Contratações publicadas no período. Modalidade 6 é o pregão eletrônico."""
        return self._page(
            "/api/consulta/v1/contratacoes/publicacao",
            {
                "dataInicial": f"{start:%Y%m%d}",
                "dataFinal": f"{end:%Y%m%d}",
                "codigoModalidadeContratacao": modality,
                "uf": state,
                "pagina": page,
                "tamanhoPagina": size,
            },
        )

    def receiving_proposals(
        self, end: date, modality: int | None = 6, state: str | None = None, page: int = 1, size: int = 50
    ) -> dict:
        return self._page(
            "/api/consulta/v1/contratacoes/proposta",
            {
                "dataFinal": f"{end:%Y%m%d}",
                "codigoModalidadeContratacao": modality,
                "uf": state,
                "pagina": page,
                "tamanhoPagina": size,
            },
        )

    def notice(self, ref: PncpRef) -> dict:
        return self._request(f"/api/consulta/v1/orgaos/{ref.cnpj}/compras/{ref.year}/{ref.sequence}").json()

    def files(self, ref: PncpRef) -> list[dict]:
        r = self._request(
            f"/api/pncp/v1/orgaos/{ref.cnpj}/compras/{ref.year}/{ref.sequence}/arquivos",
            {"pagina": 1, "tamanhoPagina": 100},
        )
        return r.json() if r.status_code != 204 and r.content else []

    def download(self, ref: PncpRef, file_sequence: int) -> tuple[bytes, str]:
        """Baixa um arquivo pelo número, e não pela URL que vem nos metadados: o host nunca varia."""
        path = (
            f"/api/pncp/v1/orgaos/{ref.cnpj}/compras/{ref.year}/{ref.sequence}/arquivos/{int(file_sequence)}"
        )
        last = "sem resposta"
        for attempt in range(self._retries):
            if attempt:
                time.sleep(self._backoff * 2 ** (attempt - 1))
            try:
                with self._http.stream("GET", self._base + path) as r:
                    if r.status_code in RETRY_STATUS:
                        last = f"HTTP {r.status_code}"
                        continue
                    if r.status_code != 200:
                        raise PncpError(f"Arquivo {file_sequence}: PNCP respondeu HTTP {r.status_code}.")
                    data = bytearray()
                    for block in r.iter_bytes():
                        data += block
                        if len(data) > self._max_bytes:
                            raise PncpError(f"Arquivo {file_sequence} passa do limite de download.")
                    return bytes(data), _filename(r.headers.get("content-disposition", ""))
            except httpx.TransportError as e:
                last = type(e).__name__
        raise PncpError(f"Não foi possível baixar o arquivo {file_sequence} ({last}).")


def _filename(disposition: str) -> str:
    m = re.search(r'filename="?([^";]+)"?', disposition)
    return re.sub(r"[^\w.\- ()]", "_", m[1].strip().split("/")[-1]) if m else ""

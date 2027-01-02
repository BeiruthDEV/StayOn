"""Monta o corpus: baixa editais do PNCP, extrai o texto e congela o resultado no repositório.

Só é preciso rodar para criar ou ampliar o conjunto. Quem quer reproduzir os números usa o texto já
congelado, porque o órgão pode trocar ou apagar arquivos no PNCP a qualquer momento.
"""

import hashlib
import json
import random
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from typing import Annotated

import typer

from editalcheck.ingest.classify import classify, role_of
from editalcheck.ingest.extract import UnsupportedFile, extract
from editalcheck.models import Document, Page
from editalcheck.pncp.client import PncpClient, PncpError, PncpRef

from .dataset import DATASET, MANIFEST, write_snapshot

app = typer.Typer(no_args_is_help=True, help=__doc__)
CANDIDATES = DATASET / "candidates.json"

STATES = [
    "SP",
    "MG",
    "PR",
    "SC",
    "RS",
    "RJ",
    "ES",
    "BA",
    "PE",
    "CE",
    "GO",
    "DF",
    "MT",
    "MS",
    "PA",
    "AM",
    "MA",
    "PB",
    "RN",
    "TO",
    "AC",
    "AL",
    "AP",
    "PI",
    "RO",
    "RR",
    "SE",
]
SUBJECT = re.compile(
    r"\b(software|notebooks?|computador(?:es)?|microcomputador|servidor(?:es)? de (?:rede|dados)|nuvem|data ?center"
    r"|firewall|switch(?:es)?|seguran[çc]a da informa|tecnologia da informa|licen[çc]as? de uso|desktops?|backup"
    r"|outsourcing de impress|links? de internet|desenvolvimento de sistemas|sistemas? (?:integrado|web|informatizado"
    r"|de gest[ãa]o)|help ?desk|storage|inform[áa]tica|saas)\b",
    re.I,
)
NOT_SUBJECT = re.compile(
    r"ve[íi]cul|merenda|limpeza predial|m[óo]veis|mobili|ambul[âa]nc|eletrodom|escolar|solar", re.I
)
MAX_PAGES_READ = 12
MIN_PAGES, MAX_PAGES = 15, 150
MIN_READABLE = 0.9
MAX_PER_STATE = 2
SEED = 2026


@app.command()
def varrer(inicio: datetime, fim: datetime) -> None:
    """Lista os pregões de TI publicados no período, estado por estado."""
    client = PncpClient()

    def state(uf: str) -> list[dict]:
        out = []
        for page in range(1, MAX_PAGES_READ + 1):
            r = client.published(inicio.date(), fim.date(), 6, uf, page)
            for n in r["data"]:
                subject = n.get("objetoCompra") or ""
                if SUBJECT.search(subject) and not NOT_SUBJECT.search(subject):
                    out.append({"pncp_id": n["numeroControlePNCP"], "state": uf, "subject": subject})
            if page >= r.get("totalPaginas", 0):
                break
        return out

    with ThreadPoolExecutor(3) as pool:
        found = [n for group in pool.map(state, STATES) for n in group]
    found.sort(key=lambda n: n["pncp_id"])
    data = {
        "from": f"{inicio:%Y-%m-%d}",
        "to": f"{fim:%Y-%m-%d}",
        "scanned_at": f"{date.today()}",
        "notices": found,
    }
    CANDIDATES.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    typer.echo(f"{len(found)} candidatos")


@app.command()
def montar(
    total: int = 30,
    segundos: Annotated[int, typer.Option(help="Para depois deste tempo. Rodar de novo continua.")] = 100,
) -> None:
    """Percorre os candidatos em ordem sorteada e congela os que cumprem os critérios, até completar."""
    notices = json.loads(CANDIDATES.read_text(encoding="utf-8"))["notices"]
    random.Random(SEED).shuffle(notices)
    manifest = _manifest()
    started = time.monotonic()
    for n in notices:
        frozen = manifest["notices"]
        if len(frozen) >= total or time.monotonic() - started > segundos:
            break
        if n["pncp_id"] in {x["pncp_id"] for x in frozen} or n["pncp_id"] in manifest["excluded"]:
            continue
        reason = _try(n, frozen)
        if reason:
            manifest["excluded"][n["pncp_id"]] = reason
        MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    typer.echo(
        f"{len(manifest['notices'])} congelados, excluídos: {dict(Counter(manifest['excluded'].values()))}"
    )


@app.command()
def excluir(pncp_id: str, motivo: str) -> None:
    """Tira um edital à mão. O motivo fica registrado no manifesto."""
    manifest = _manifest()
    manifest["notices"] = [n for n in manifest["notices"] if n["pncp_id"] != pncp_id]
    manifest["excluded"][pncp_id] = motivo
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def _manifest() -> dict:
    return (
        json.loads(MANIFEST.read_text(encoding="utf-8"))
        if MANIFEST.exists()
        else {"notices": [], "excluded": {}}
    )


def _try(candidate: dict, frozen: list[dict]) -> str | None:
    """Congela o edital ou devolve o motivo de ele não servir."""
    ref = PncpRef.parse(candidate["pncp_id"])
    if sum(n["state"] == candidate["state"] for n in frozen) >= MAX_PER_STATE:
        return "estado já tem o máximo de editais"
    if any(n["pncp_id"][:14] == ref.cnpj for n in frozen):
        return "órgão já representado"
    client = PncpClient(retries=3)
    documents: list[tuple[Document, str]] = []
    seen: set[str] = set()
    try:
        meta = client.notice(ref)
        for f in client.files(ref):
            if (
                not f.get("statusAtivo", True)
                or role_of(f["titulo"], f.get("tipoDocumentoNome")) == "auxiliar"
            ):
                continue
            data, name = client.download(ref, f["sequencialDocumento"])
            try:
                parts = extract(data, name or f["titulo"])
            except UnsupportedFile:
                continue
            for part in parts:
                sha = hashlib.sha256(part.data).hexdigest()
                if sha in seen:
                    continue
                seen.add(sha)
                d = Document(
                    ordinal=len(documents),
                    title=f["titulo"] if len(parts) == 1 else part.filename,
                    kind=f.get("tipoDocumentoNome"),
                    sha256=sha,
                    paginated=part.paginated,
                )
                d.pages = [Page(number=p.number, text=p.text, method=p.method) for p in part.pages]
                documents.append(d)
    except PncpError as e:
        return f"falha no PNCP: {e}"[:120]
    if not documents:
        return "sem PDF ou DOCX"
    classify(documents)
    active = [d for d in documents if d.status == "active"]
    active.sort(key=lambda d: (d.role != "edital", d.ordinal))
    if not any(d.role == "edital" for d in active):
        return "nenhum arquivo reconhecido como edital"
    pages = [p for d in active for p in d.pages]
    if not MIN_PAGES <= len(pages) <= MAX_PAGES:
        return f"fora da faixa de {MIN_PAGES} a {MAX_PAGES} páginas"
    if sum(p.method == "text" for p in pages) < MIN_READABLE * len(pages):
        return "mais de 10% das páginas são imagem"

    key = f"e{max([int(n['key'][1:]) for n in frozen], default=0) + 1:02d}"
    digest = write_snapshot(
        key,
        {
            "documents": [
                {
                    "title": d.title,
                    "sha256": d.sha256,
                    "paginated": d.paginated,
                    "pages": [{"number": p.number, "text": p.text, "method": p.method} for p in d.pages],
                }
                for d in active
            ]
        },
    )
    frozen.append(
        {
            "key": key,
            "pncp_id": ref.control_number,
            "url": ref.portal_url,
            "subject": meta.get("objetoCompra"),
            "buyer_name": (meta.get("orgaoEntidade") or {}).get("razaoSocial"),
            "state": candidate["state"],
            "published_at": meta.get("dataPublicacaoPncp"),
            "snapshot_sha256": digest,
            "documents": [{"title": d.title, "sha256": d.sha256, "pages": len(d.pages)} for d in active],
        }
    )
    typer.echo(
        f"{key} {ref.control_number} {len(pages)} p. {(meta.get('objetoCompra') or '')[:80]}", err=True
    )
    return None


if __name__ == "__main__":
    app()

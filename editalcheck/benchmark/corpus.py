"""Monta o corpus: baixa editais do PNCP, extrai o texto e congela o resultado no repositório.

Só é preciso rodar para criar ou ampliar o conjunto. Quem quer reproduzir os números usa o texto já
congelado, porque o órgão pode trocar ou apagar arquivos no PNCP a qualquer momento.
"""

import hashlib
import json
from typing import Annotated

import typer

from editalcheck.ingest.extract import UnsupportedFile, extract
from editalcheck.pncp.client import PncpClient, PncpRef

from .dataset import MANIFEST, write_snapshot

app = typer.Typer(no_args_is_help=True, help=__doc__)


@app.command()
def congelar(
    chave: str,
    referencia: str,
    arquivos: Annotated[str, typer.Option(help="Números separados por vírgula")] = "",
) -> None:
    """Congela um edital. Exemplo: congelar e01 00394460005887-1-000021/2026 --arquivos 1,2"""
    client, ref = PncpClient(), PncpRef.parse(referencia)
    meta = client.notice(ref)
    wanted = {int(n) for n in arquivos.split(",") if n}
    documents, seen = [], set()
    for f in client.files(ref):
        if wanted and f["sequencialDocumento"] not in wanted:
            continue
        data, name = client.download(ref, f["sequencialDocumento"])
        try:
            parts = extract(data, name or f["titulo"])
        except UnsupportedFile as e:
            typer.echo(f"{f['titulo']}: {e}", err=True)
            continue
        for part in parts:
            sha = hashlib.sha256(part.data).hexdigest()
            if sha in seen:
                continue
            seen.add(sha)
            documents.append(
                {
                    "title": f["titulo"] if len(parts) == 1 else part.filename,
                    "sha256": sha,
                    "paginated": part.paginated,
                    "pages": [{"number": p.number, "text": p.text, "method": p.method} for p in part.pages],
                }
            )
    documents.sort(key=lambda d: "edital" not in d["title"].lower())
    digest = write_snapshot(chave, {"documents": documents})
    entry = {
        "key": chave,
        "pncp_id": ref.control_number,
        "url": ref.portal_url,
        "subject": meta.get("objetoCompra"),
        "buyer_name": (meta.get("orgaoEntidade") or {}).get("razaoSocial"),
        "state": (meta.get("unidadeOrgao") or {}).get("ufSigla"),
        "published_at": meta.get("dataPublicacaoPncp"),
        "snapshot_sha256": digest,
        "documents": [
            {
                "title": d["title"],
                "sha256": d["sha256"],
                "pages": len(d["pages"]),
                "ocr_pages": sum(p["method"] == "ocr" for p in d["pages"]),
                "empty_pages": sum(p["method"] == "empty" for p in d["pages"]),
            }
            for d in documents
        ],
    }
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {"notices": []}
    manifest["notices"] = sorted(
        [n for n in manifest["notices"] if n["key"] != chave] + [entry], key=lambda n: n["key"]
    )
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n")
    typer.echo(json.dumps(entry["documents"], ensure_ascii=False))


if __name__ == "__main__":
    app()

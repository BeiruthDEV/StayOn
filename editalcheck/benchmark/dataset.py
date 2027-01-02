"""Leitura do conjunto de teste e carga do corpus congelado no banco."""

import gzip
import hashlib
import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from editalcheck.ingest.extract import PageText
from editalcheck.ingest.importer import index_version
from editalcheck.ingest.segment import build_chunks, segment_document
from editalcheck.models import Document, Notice, Page, Version
from editalcheck.review.service import find_quote

from .metrics import Span

ROOT = Path(__file__).parent
DATASET, RESULTS = ROOT / "dataset", ROOT / "results"
SNAPSHOTS = DATASET / "snapshots"
MANIFEST, QUESTIONS = DATASET / "manifest.json", DATASET / "questions.jsonl"
REVIEWS = DATASET / "human_review.jsonl"


@dataclass
class Question:
    id: str
    notice: str
    kind: str
    question: str
    answerable: bool
    expected: list[list[str]]
    evidence: list[dict]
    reference: str


def read_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def append_jsonl(path: Path, row: dict) -> None:
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def load_manifest() -> list[dict]:
    return json.loads(MANIFEST.read_text(encoding="utf-8"))["notices"]


def load_questions() -> list[Question]:
    return [Question(**q) for q in read_jsonl(QUESTIONS)]


def snapshot_path(key: str) -> Path:
    return SNAPSHOTS / f"{key}.json.gz"


def read_snapshot(key: str) -> dict:
    return json.loads(gzip.decompress(snapshot_path(key).read_bytes()))


def write_snapshot(key: str, data: dict) -> str:
    # mtime=0 deixa o arquivo idêntico a cada geração, e o hash no manifesto continua valendo.
    raw = gzip.compress(json.dumps(data, ensure_ascii=False, sort_keys=True).encode(), mtime=0)
    SNAPSHOTS.mkdir(parents=True, exist_ok=True)
    snapshot_path(key).write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()


@cache
def index_fingerprint(key: str) -> str:
    """Muda quando muda o texto congelado ou a divisão em trechos, para nunca medir com índice velho."""
    digest = hashlib.sha256()
    for d in read_snapshot(key)["documents"]:
        segments = segment_document([PageText(**p) for p in d["pages"]])
        for c in build_chunks(segments, d["title"]):
            digest.update(f"{c.section}\n{c.text}\n".encode())
    return digest.hexdigest()


def load_version(session: Session, key: str) -> Version:
    """Indexa o edital a partir do texto congelado. Não baixa nada e não depende do PNCP estar no ar."""
    entry = next(n for n in load_manifest() if n["key"] == key)
    raw = snapshot_path(key).read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != entry["snapshot_sha256"]:
        raise RuntimeError(f"O texto congelado de {key} não bate com o manifesto.")
    notice_id, fingerprint = f"bench:{key}", index_fingerprint(key)
    notice = session.scalar(select(Notice).where(Notice.pncp_id == notice_id))
    if notice and notice.versions and notice.versions[0].fingerprint == fingerprint:
        version = notice.versions[0]
        index_is_current = version.embed_model is not None
        return version if index_is_current else _index(session, version)
    if notice:
        session.delete(notice)
        session.flush()
    data = read_snapshot(key)
    notice = Notice(pncp_id=notice_id, subject=entry["subject"], buyer_name=entry["buyer_name"])
    session.add(notice)
    session.flush()
    version = Version(notice_id=notice.id, number=1, fingerprint=fingerprint)
    session.add(version)
    session.flush()
    for i, d in enumerate(data["documents"]):
        document = Document(
            version_id=version.id,
            ordinal=i,
            title=d["title"],
            filename=d["title"],
            sha256=d["sha256"],
            size_bytes=0,
            paginated=d["paginated"],
            storage_path="",
        )
        document.pages = [Page(number=p["number"], text=p["text"], method=p["method"]) for p in d["pages"]]
        session.add(document)
    session.flush()
    return _index(session, version)


def _index(session: Session, version: Version) -> Version:
    index_version(session, version)
    return version


def gold_spans(question: Question, snapshot: dict) -> list[Span]:
    """Converte as citações de referência em posições no texto. Citação que não está lá é erro do conjunto."""
    pages = {(d["sha256"], p["number"]): p["text"] for d in snapshot["documents"] for p in d["pages"]}
    out = []
    for e in question.evidence:
        text = pages.get((e["document"], e["page"]))
        span = find_quote(text, e["quote"]) if text is not None else None
        if span is None:
            raise ValueError(
                f"{question.id}: citação não encontrada na página {e['page']}: {e['quote'][:60]}"
            )
        out.append((e["document"], e["page"], *span))
    return out

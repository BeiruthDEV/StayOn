"""Conferência humana das perguntas do benchmark, no navegador. Só precisa do Python, sem instalar nada.

Uso: python benchmark/conferir.py
"""

import gzip
import json
import sys
import threading
import webbrowser
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DATASET = Path(__file__).resolve().parent / "dataset"
REVIEWS = DATASET / "human_review.jsonl"
PAGE = Path(__file__).resolve().parent / "conferir.html"
PORT = 8765
LOCK = threading.Lock()


def read_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def overview() -> dict:
    notices = json.loads((DATASET / "manifest.json").read_text(encoding="utf-8"))["notices"]
    return {
        "questions": read_jsonl(DATASET / "questions.jsonl"),
        "notices": {n["key"]: {k: n[k] for k in ("url", "subject", "buyer_name")} for n in notices},
        "reviews": {r["id"]: r for r in read_jsonl(REVIEWS)},
    }


def notice_text(key: str) -> dict:
    if key not in {q["notice"] for q in read_jsonl(DATASET / "questions.jsonl")}:
        raise KeyError(key)
    return json.loads(gzip.decompress((DATASET / "snapshots" / f"{key}.json.gz").read_bytes()))


def save(review: dict) -> None:
    """Guarda um veredito por pergunta: conferir de novo troca o anterior."""
    if review.get("verdict") not in {"ok", "wrong"} or not str(review.get("reviewer", "")).strip():
        raise ValueError("Faltou o veredito ou o nome de quem conferiu.")
    if review["verdict"] == "wrong" and not str(review.get("note", "")).strip():
        raise ValueError("Diga o que está errado.")
    if review.get("id") not in {q["id"] for q in read_jsonl(DATASET / "questions.jsonl")}:
        raise ValueError("Pergunta desconhecida.")
    with LOCK:
        rows = {r["id"]: r for r in read_jsonl(REVIEWS)}
        rows[review["id"]] = {
            "id": review["id"],
            "verdict": review["verdict"],
            "note": str(review.get("note", "")).strip(),
            "reviewer": str(review["reviewer"]).strip(),
            "reviewed_at": datetime.now(UTC).isoformat(timespec="seconds"),
        }
        text = "".join(json.dumps(rows[k], ensure_ascii=False) + "\n" for k in sorted(rows))
        temporary = REVIEWS.with_suffix(".tmp")
        temporary.write_text(text, encoding="utf-8", newline="\n")
        temporary.replace(REVIEWS)


class Handler(BaseHTTPRequestHandler):
    def _send(self, body: bytes, kind: str, status: int = 200) -> None:
        self.send_response(status)
        self.send_header("Content-Type", f"{kind}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, data: object, status: int = 200) -> None:
        self._send(json.dumps(data, ensure_ascii=False).encode(), "application/json", status)

    def _local(self) -> bool:
        """Recusa pedidos vindos de outro site aberto no mesmo navegador."""
        host = self.headers.get("Host", "")
        origin = self.headers.get("Origin")
        allowed = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
        return host in allowed and (origin is None or origin.removeprefix("http://") in allowed)

    def do_GET(self) -> None:
        if not self._local():
            return self._json({"error": "Pedido recusado."}, 403)
        if self.path == "/":
            return self._send(PAGE.read_bytes(), "text/html")
        if self.path == "/dados":
            return self._json(overview())
        if self.path.startswith("/edital/"):
            try:
                return self._json(notice_text(self.path.removeprefix("/edital/")))
            except KeyError:
                pass
        return self._json({"error": "Não encontrado."}, 404)

    def do_POST(self) -> None:
        if not self._local() or self.headers.get("Content-Type") != "application/json":
            return self._json({"error": "Pedido recusado."}, 403)
        try:
            save(json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0)))))
        except (ValueError, KeyError) as e:
            return self._json({"error": str(e)}, 400)
        return self._json({"ok": True})

    def log_message(self, *_args: object) -> None: ...


def main() -> None:
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"A porta {PORT} está ocupada. Feche a outra conferência e tente de novo.")
    url = f"http://localhost:{PORT}"
    print(f"Conferência aberta em {url}\nCtrl+C para encerrar. Tudo já fica salvo a cada resposta.")
    if "--sem-navegador" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        done = read_jsonl(REVIEWS)
        print(
            f"\n{len(done)} perguntas conferidas, {sum(r['verdict'] == 'wrong' for r in done)} com problema."
        )


if __name__ == "__main__":
    main()

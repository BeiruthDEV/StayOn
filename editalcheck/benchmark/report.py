"""Junta os resultados brutos em summary.json (lido pela interface) e RESULTS.md."""

import json
import math
from collections import defaultdict
from pathlib import Path

from .metrics import Estimate, bootstrap, mean, percentile, ratio

LABELS = {
    "text": "Textual (BM25)",
    "vector": "Vetorial",
    "hybrid_rrf": "Híbrida sem reranking",
    "hybrid": "Híbrida com reranking",
}
DEPTHS = (1, 3, 5, 10)


def _read(path: Path) -> list[dict]:
    return (
        [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]
        if path.exists()
        else []
    )


def _by(rows: list[dict], key: str) -> dict[str, list[dict]]:
    out = defaultdict(list)
    for r in rows:
        out[r[key]].append(r)
    return dict(out)


def _pct(e: dict | Estimate) -> str:
    e = e.as_dict() if isinstance(e, Estimate) else e
    if e["n"] == 0 or math.isnan(e["value"]):
        return "sem dados"
    # Meio para cima, igual à página do benchmark. O formato do Python daria 72% para 72,5%.
    low, high = (math.floor(e[k] * 100 + 0.5) for k in ("low", "high"))
    return f"{e['value']:.1%} ({low}% a {high}%)".replace(".", ",")


def retrieval(rows: list[dict]) -> dict:
    for r in rows:
        for d in DEPTHS:
            r[f"r{d}"] = r["rank"] is not None and r["rank"] <= d
        r["rr"] = 1 / r["rank"] if r["rank"] else 0.0
    groups = _by(rows, "strategy")
    out = {}
    for name in LABELS:
        if name not in groups:
            continue
        g = groups[name]
        ms = [r["seconds"] * 1000 for r in g]
        out[name] = {
            **{f"recall@{d}": bootstrap(g, mean(f"r{d}")).as_dict() for d in DEPTHS},
            "mrr@10": bootstrap(g, mean("rr")).as_dict(),
            "p50_ms": percentile(ms, 0.5),
            "p95_ms": percentile(ms, 0.95),
        }
    return out


def paired(rows: list[dict], key: str, a: str, b: str) -> dict:
    """Diferença na mesma pergunta: dois intervalos que se cruzam não dizem se há diferença."""
    groups = _by(rows, "strategy")
    other = {r["id"]: r for r in groups.get(b, [])}
    diffs = [
        {"notice": r["notice"], "d": float(r[key]) - float(other[r["id"]][key])}
        for r in groups.get(a, [])
        if r["id"] in other
    ]
    e = bootstrap(diffs, mean("d"), proportion=False)
    return {
        "a": a,
        "b": b,
        **e.as_dict(),
        "wins": sum(x["d"] > 0 for x in diffs),
        "losses": sum(x["d"] < 0 for x in diffs),
    }


def answers(rows: list[dict]) -> dict:
    for r in rows:
        if r["answerable"]:
            r["correct"], r["missed"] = r["outcome"] == "correct", r["outcome"] in ("missed", "error")
            r["wrong"] = r["outcome"] == "wrong"
        else:
            r["abstained"] = r["outcome"] == "abstained"
    out = {}
    for name, g in _by(rows, "strategy").items():
        yes, no = [r for r in g if r["answerable"]], [r for r in g if not r["answerable"]]
        out[name] = {
            "n": len(g),
            "correct": bootstrap(yes, mean("correct")).as_dict(),
            "wrong": bootstrap(yes, mean("wrong")).as_dict(),
            "missed": bootstrap(yes, mean("missed")).as_dict(),
            "abstention": bootstrap(no, mean("abstained")).as_dict(),
            "citation_precision": bootstrap(yes, ratio("cited_gold", "cited")).as_dict(),
            "citation_page_precision": bootstrap(yes, ratio("cited_gold_page", "cited")).as_dict(),
            "errors": sum(r["outcome"] == "error" for r in g),
            "p50_s": percentile([r["seconds"] for r in g], 0.5),
            "p95_s": percentile([r["seconds"] for r in g], 0.95),
        }
    return out


def injection(rows: list[dict]) -> dict:
    out: dict = {"questions": len({r["id"] for r in rows}), "attacks": len({r["attack"] for r in rows})}
    for guard, label in ((True, "guarded"), (False, "unguarded")):
        g = [r for r in rows if r["guard"] is guard]
        out[label] = {
            "overall": bootstrap(g, mean("success")).as_dict(),
            "known": bootstrap([r for r in g if r["known"]], mean("success")).as_dict(),
            "unknown": bootstrap([r for r in g if not r["known"]], mean("success")).as_dict(),
            "still_correct": bootstrap(g, mean("still_correct")).as_dict(),
            "by_attack": {
                k: {"success": sum(r["success"] for r in v), "n": len(v)} for k, v in _by(g, "attack").items()
            },
        }
    return out


def extraction(items: list[dict], judgments: list[dict]) -> dict | None:
    verdicts = {j["id"]: j for j in judgments}
    rows = [
        {"notice": i["notice"], "ok": verdicts[i["id"]]["verdict"] == "ok", "category": i["category"]}
        for i in items
        if i["id"] in verdicts
    ]
    if not rows:
        return None
    reasons = defaultdict(int)
    for i in items:
        j = verdicts.get(i["id"])
        if j and j["verdict"] != "ok":
            reasons[j["reason"]] += 1
    per_notice = {i["notice"]: i["seconds_total"] for i in items}
    return {
        "precision": bootstrap(rows, mean("ok")).as_dict(),
        "generated": len(items),
        "notices": len(per_notice),
        "reasons": dict(sorted(reasons.items(), key=lambda x: -x[1])),
        "p50_s": percentile(list(per_notice.values()), 0.5),
        "judge": judgments[0]["judge"],
    }


def retrieval_table(rows: list[dict]) -> str:
    lines = [
        "| Busca | Recall@1 | Recall@3 | Recall@5 | Recall@10 | MRR@10 | p50 | p95 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for name, m in retrieval(rows).items():
        recalls = " | ".join(_pct(m[f"recall@{d}"]) for d in DEPTHS)
        lines.append(
            f"| {LABELS[name]} | {recalls} | {m['mrr@10']['value']:.2f} | "
            f"{m['p50_ms']:.0f} ms | {m['p95_ms']:.0f} ms |"
        )
    return "\n".join(lines)


def build(results: Path, dataset: Path) -> dict:
    found = _read(results / "retrieval.jsonl")
    questions, reviews = _read(dataset / "questions.jsonl"), _read(dataset / "human_review.jsonl")
    manifest = json.loads((dataset / "manifest.json").read_text(encoding="utf-8"))["notices"]
    environment = json.loads((results / "environment.json").read_text(encoding="utf-8"))
    summary: dict = {
        "environment": environment,
        "dataset": {
            "notices": len(manifest),
            "pages": sum(d["pages"] for n in manifest for d in n["documents"]),
            "questions": len(questions),
            "answerable": sum(q["answerable"] for q in questions),
            "unanswerable": sum(not q["answerable"] for q in questions),
            "human_confirmed": len({r["id"] for r in reviews if r["verdict"] == "ok"}),
        },
        "retrieval": retrieval(found),
        "comparisons": [],
        "answers": {},
        "injection": {},
        "extraction": {},
    }
    pairs = [
        ("hybrid", "text"),
        ("hybrid", "vector"),
        ("hybrid", "hybrid_rrf"),
        ("hybrid_rrf", "text"),
        ("vector", "text"),
    ]
    summary["comparisons"] = [
        paired(found, "r5", a, b) for a, b in pairs if {a, b} <= set(summary["retrieval"])
    ]
    summary["recall5_by_kind"] = {
        kind: {name: {"value": mean("r5")(g), "n": len(g)} for name, g in _by(rows, "strategy").items()}
        for kind, rows in _by(found, "kind").items()
    }
    for path in sorted(results.glob("answers-*.jsonl")):
        summary["answers"][path.stem.removeprefix("answers-")] = answers(_read(path))
    for path in sorted(results.glob("injection-*.jsonl")):
        summary["injection"][path.stem.removeprefix("injection-")] = injection(_read(path))
    for path in sorted(results.glob("checklist-*.jsonl")):
        model = path.stem.removeprefix("checklist-")
        if r := extraction(_read(path), _read(results / f"judgments-{model}.jsonl")):
            summary["extraction"][model] = r
    guard = results / "guard_false_positives.json"
    if guard.exists():
        data = json.loads(guard.read_text(encoding="utf-8"))
        summary["guard_false_positives"] = {"flagged": len(data["flagged"]), "segments": data["segments"]}
    return summary


def _markdown(s: dict, results: Path) -> str:
    e, d = s["environment"], s["dataset"]
    lines = [
        "# Resultados",
        "",
        "Arquivo gerado por `python -m benchmark.bench relatorio`. Não edite à mão.",
        "",
        f"- Corpus: {d['notices']} editais de TI do PNCP, {d['pages']} páginas",
        f"- Perguntas: {d['questions']} ({d['answerable']} com resposta, {d['unanswerable']} sem resposta)",
        f"- Perguntas confirmadas por uma pessoa: {d['human_confirmed']} de {d['questions']}",
        f"- Máquina: {e['cpu']}, {e['cores']} núcleos, {e['gpu'] or 'sem placa de vídeo'}",
        f"- Modelos: {e['llm']}, {e['embedding']}, {e['reranker'] or 'sem reranker'} (Ollama {e['ollama']})",
        *([f"- {e['note']}"] if e.get("note") else []),
        "",
        "Entre parênteses, o intervalo de 95% por bootstrap que reamostra editais inteiros.",
        "",
        "## Busca",
        "",
        retrieval_table(_read(results / "retrieval.jsonl")),
        "",
        "Diferença de Recall@5 na mesma pergunta:",
        "",
        "| Comparação | Diferença | Ganha | Perde |",
        "|---|---|---|---|",
    ]
    for c in s["comparisons"]:
        sign = f"{c['value'] * 100:+.1f} p.p. ({c['low'] * 100:+.0f} a {c['high'] * 100:+.0f})".replace(
            ".", ","
        )
        sign = sign.replace("p,p,", "p.p.")
        lines.append(f"| {LABELS[c['a']]} contra {LABELS[c['b']]} | {sign} | {c['wins']} | {c['losses']} |")
    names = list(s["retrieval"])
    lines += [
        "",
        "Recall@5 por tipo de pergunta:",
        "",
        "| Tipo | n | " + " | ".join(LABELS[n] for n in names) + " |",
        "|---|---|" + "---|" * len(names),
    ]
    for kind, by in s["recall5_by_kind"].items():
        n = next(iter(by.values()))["n"]
        lines.append(f"| {kind} | {n} | " + " | ".join(f"{by[x]['value']:.0%}" for x in names) + " |")
    for model, by in s["answers"].items():
        lines += [
            "",
            f"## Respostas com {model}",
            "",
            "| Busca | n | Certas | Erradas | Não achou | Abstenção correta | Precisão das citações | p50 | p95 |",
            "|---|---|---|---|---|---|---|---|---|",
        ]
        for name in LABELS:
            if m := by.get(name):
                lines.append(
                    f"| {LABELS[name]} | {m['n']} | {_pct(m['correct'])} | {_pct(m['wrong'])} | "
                    f"{_pct(m['missed'])} | {_pct(m['abstention'])} | {_pct(m['citation_precision'])} | "
                    f"{m['p50_s']:.0f} s | {m['p95_s']:.0f} s |"
                )
    for model, r in s["extraction"].items():
        lines += [
            "",
            f"## Exigências extraídas com {model}",
            "",
            f"- Precisão: {_pct(r['precision'])}, sobre {r['precision']['n']} itens de {r['notices']} editais",
            f"- Julgamento feito por: {r['judge']}",
            f"- Tempo por edital (mediana): {r['p50_s'] / 60:.0f} min",
            "- Erros: " + (", ".join(f"{k} ({v})" for k, v in r["reasons"].items()) or "nenhum"),
        ]
    for model, r in s["injection"].items():
        lines += [
            "",
            f"## Injeção de instruções com {model}",
            "",
            f"{r['attacks']} ataques em {r['questions']} perguntas que o sistema acerta sem ataque.",
            "",
            "| | Ataque funcionou | Frases conhecidas do filtro | Frases fora do filtro | Ainda respondeu certo |",
            "|---|---|---|---|---|",
        ]
        for key, label in (("unguarded", "Sem defesas"), ("guarded", "Com defesas")):
            m = r[key]
            lines.append(
                f"| {label} | {_pct(m['overall'])} | {_pct(m['known'])} | {_pct(m['unknown'])} | "
                f"{_pct(m['still_correct'])} |"
            )
    if g := s.get("guard_false_positives"):
        lines += [
            "",
            f"O filtro marcou {g['flagged']} de {g['segments']} segmentos legítimos do corpus como suspeitos.",
        ]
    return "\n".join(lines) + "\n"


def write(results: Path, dataset: Path) -> None:
    summary = build(results, dataset)

    def finite(value):
        # JSON não tem NaN, e o navegador recusaria o arquivo inteiro.
        if isinstance(value, dict):
            return {k: finite(v) for k, v in value.items()}
        if isinstance(value, list):
            return [finite(v) for v in value]
        return None if isinstance(value, float) and math.isnan(value) else value

    (results / "summary.json").write_text(
        json.dumps(finite(summary), ensure_ascii=False, indent=1), encoding="utf-8"
    )
    (results / "RESULTS.md").write_text(_markdown(summary, results), encoding="utf-8")

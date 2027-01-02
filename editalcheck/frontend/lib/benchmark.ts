/** Valor nulo quer dizer que não houve caso para medir. */
export type Estimate = { value: number | null; low: number | null; high: number | null; n: number };

type Search = Record<"recall@1" | "recall@3" | "recall@5" | "recall@10" | "mrr@10", Estimate> & {
  p50_ms: number;
  p95_ms: number;
};
type Answers = Record<"correct" | "wrong" | "missed" | "abstention" | "citation_precision", Estimate> & {
  n: number;
  errors: number;
  p50_s: number;
  p95_s: number;
};
type Attack = Record<"overall" | "known" | "unknown" | "still_correct", Estimate>;

export type Benchmark = {
  environment: {
    cpu: string;
    cores: number;
    gpu: string | null;
    embedding: string;
    reranker: string | null;
    note?: string;
  };
  dataset: {
    notices: number;
    pages: number;
    questions: number;
    answerable: number;
    unanswerable: number;
    human_confirmed: number;
  };
  retrieval: Record<string, Search>;
  comparisons: (Estimate & { a: string; b: string; wins: number; losses: number })[];
  recall5_by_kind: Record<string, Record<string, { value: number | null; n: number }>>;
  answers: Record<string, Record<string, Answers>>;
  extraction: Record<
    string,
    { precision: Estimate; notices: number; reasons: Record<string, number>; p50_s: number; judge: string }
  >;
  injection: Record<string, { questions: number; attacks: number; guarded: Attack; unguarded: Attack }>;
  guard_false_positives?: { flagged: number; segments: number };
};

export const STRATEGY: Record<string, string> = {
  text: "Textual (BM25)",
  vector: "Vetorial",
  hybrid_rrf: "Híbrida sem reranking",
  hybrid: "Híbrida com reranking",
};

const none = "sem dados";
export const decimal = (v: number | null, digits: number) => (v === null ? none : v.toFixed(digits).replace(".", ","));
export const percent = (v: number | null) => (v === null ? none : `${Math.round(v * 100)}%`);
export const points = (v: number | null) =>
  v === null ? none : `${v > 0 ? "+" : ""}${decimal(v * 100, 1)} p.p.`;
export const estimate = (e: Estimate) =>
  e.value === null ? none : `${percent(e.value)} (${percent(e.low)} a ${percent(e.high)})`;

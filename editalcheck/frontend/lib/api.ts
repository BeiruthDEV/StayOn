export type Citation = {
  document_id: string;
  document_title: string;
  paginated?: boolean;
  page: number;
  start: number;
  end: number;
  quote: string;
};

export type DocumentInfo = {
  id: string;
  title: string;
  kind: string | null;
  role: "edital" | "referencia" | "anexo" | "retificacao" | "auxiliar";
  /** Só documentos ativos entram na busca e no checklist. */
  status: "active" | "superseded" | "auxiliary";
  superseded_by: string | null;
  size_bytes: number;
  paginated: boolean;
  published_at: string | null;
  source_url: string | null;
  page_count: number;
  unreadable_pages: number;
};

export type Version = {
  id: string;
  number: number;
  captured_at: string;
  warnings: string[];
  documents: DocumentInfo[];
};

export type RequirementStatus = "pending" | "accepted" | "rejected";

export type NoticeSummary = {
  id: string;
  pncp_id: string | null;
  buyer_name: string;
  state: string | null;
  city: string | null;
  subject: string;
  estimated_value: number | null;
  proposals_close_at: string | null;
  source_url: string | null;
  version_count: number;
  checklist_status: "in_review" | "approved" | null;
  checklist_progress: Partial<Record<RequirementStatus, number>>;
};

export type Notice = NoticeSummary & { modality: string | null; number: string | null; versions: Version[] };

export type Requirement = {
  id: string;
  category: string;
  title: string;
  mandatory: boolean;
  citations: Citation[];
  flags: string[];
  status: RequirementStatus;
  origin: "ai" | "human";
  edited: boolean;
  note: string | null;
  reviewed_by: string | null;
};

export type Checklist = {
  id: string;
  version_id: string;
  status: "in_review" | "approved";
  model: string;
  trace: {
    categories?: {
      category: string;
      dropped: number;
      unsupported?: string[];
      items: number;
      error?: string;
      suspicious_pages?: number[];
    }[];
  };
  approved_at: string | null;
  approved_by: string | null;
  requirements: Requirement[];
};

export type Deadline = {
  kind: string;
  label: string;
  value: string;
  due_at: string | null;
  source: "pncp" | "documento";
  citation: Citation | null;
};

export type Answer = {
  found: boolean;
  answer: string;
  citations: Citation[];
  reason: string | null;
  warnings: string[];
  reranked: boolean;
  timings: { retrieve_s: number; generate_s?: number };
};

export type Change = {
  kind: "added" | "removed" | "changed";
  tags: string[];
  words: { op: "equal" | "added" | "removed"; text: string }[];
  before: Citation | null;
  after: Citation | null;
};

export type Diff = {
  changes: Change[];
  unchanged: number;
  renumbered: number;
  broken_citations: { requirement_id: string; title: string; citations: Citation[] }[];
};

export type Job = {
  status: "queued" | "running" | "done" | "failed";
  message: string;
  progress: number;
  result: Record<string, string> | null;
};

export type PncpItem = {
  pncp_id: string;
  subject: string;
  buyer_name: string;
  state: string | null;
  city: string | null;
  proposals_close_at: string | null;
};

export async function request<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...rest,
      ...(json !== undefined && {
        body: JSON.stringify(json),
        headers: { "Content-Type": "application/json" },
      }),
    });
  } catch {
    throw new Error("Sem conexão com o servidor.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = typeof body?.detail === "string" ? body.detail : null;
    throw new Error(detail ?? `O servidor respondeu com erro ${response.status}.`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const message = (error: unknown) => (error instanceof Error ? error.message : "Algo deu errado.");

const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const formatDate = (value: string) => dateTime.format(new Date(value));
export const formatMoney = (value: number) => money.format(value);

/** "p. 12" em arquivos paginados e "bloco 12" em DOCX, que não guarda página. */
export const place = (c: Pick<Citation, "page" | "paginated">) =>
  `${c.paginated === false ? "bloco" : "p."} ${c.page}`;

"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { ImportPanel } from "@/components/import-panel";
import { Empty, Loading, Notice, Tag } from "@/components/ui";
import { type NoticeSummary, formatDate, formatMoney } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Health = { ollama: boolean; models: Record<string, { name: string; ready: boolean }>; reranker: boolean };

function reviewState(n: NoticeSummary) {
  if (n.checklist_status === "approved") return <Tag tone="ok">Aprovado</Tag>;
  if (n.checklist_status === "in_review") {
    const pending = n.checklist_progress.pending ?? 0;
    return <Tag tone="warn">{pending ? `${pending} a revisar` : "Pronto para aprovar"}</Tag>;
  }
  return <Tag>Sem checklist</Tag>;
}

export default function Home() {
  const [term, setTerm] = useState("");
  const deferred = useDeferredValue(term);
  const { data, error, loading } = useApi<NoticeSummary[]>(`/notices?term=${encodeURIComponent(deferred)}`);
  const { data: health } = useApi<Health>("/health");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-labelledby="titulo" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h1 id="titulo" className="text-2xl font-semibold tracking-tight">
            Editais
          </h1>
          <input
            aria-label="Filtrar por objeto ou órgão"
            placeholder="Filtrar por objeto ou órgão"
            className="field sm:max-w-xs"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        {loading && !data && <Loading />}
        {data?.length === 0 && (
          <Empty title={term ? "Nenhum edital com esse filtro" : "Nenhum edital importado"}>
            {!term && "Cole o link de um edital do PNCP para começar."}
          </Empty>
        )}
        {!!data?.length && (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {data.map((n) => (
              <li key={n.id}>
                <Link
                  href={`/editais/${n.id}`}
                  className="grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-sunken sm:grid-cols-[minmax(0,1fr)_170px_150px]"
                >
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-medium">{n.subject}</p>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      {n.buyer_name}
                      {n.state && ` · ${n.city}/${n.state}`}
                    </p>
                  </div>
                  <div className="text-sm">
                    <p className="text-muted">Encerramento</p>
                    <p className="tabular-nums">
                      {n.proposals_close_at ? formatDate(n.proposals_close_at) : "Não informado"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-1 sm:flex-col">
                    {reviewState(n)}
                    {n.version_count > 1 && <Tag tone="accent">{n.version_count} versões</Tag>}
                    {n.estimated_value && (
                      <span className="text-[13px] text-muted tabular-nums">{formatMoney(n.estimated_value)}</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="space-y-4 max-lg:order-first">
        {health && !health.ollama && (
          <Notice tone="bad">O Ollama está fora do ar. Importar, perguntar e gerar checklist não vão funcionar.</Notice>
        )}
        {health?.ollama &&
          Object.values(health.models)
            .filter((m) => !m.ready)
            .map((m) => (
              <Notice key={m.name}>
                Falta o modelo {m.name}. Rode <code>ollama pull {m.name}</code>.
              </Notice>
            ))}
        {health && !health.reranker && (
          <Notice>
            Sem o modelo de reordenação, a busca híbrida usa só a fusão das duas listas. Rode{" "}
            <code>editalcheck baixar-reranker</code>.
          </Notice>
        )}
        <ImportPanel />
      </div>
    </div>
  );
}

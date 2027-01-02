"use client";

import { Intervals, Table } from "@/components/intervals";
import { Empty, Loading, Notice } from "@/components/ui";
import type { Benchmark } from "@/lib/benchmark";
import { STRATEGY, decimal, estimate, percent, points } from "@/lib/benchmark";
import { useApi } from "@/lib/hooks";

const KINDS: Record<string, string> = {
  prazo: "Prazo",
  habilitacao: "Habilitação",
  tecnica: "Técnica",
  valor: "Valor",
  condicao: "Condição",
};
const USED = "hybrid";

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t border-line pt-8 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="mt-1 max-w-[60ch] text-sm text-muted">{lead}</p>
      </div>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  );
}

export default function Page() {
  const { data, error, loading } = useApi<Benchmark>("/benchmark");
  if (loading) return <Loading />;
  if (error || !data) return <Empty title="Sem resultados">{error}</Empty>;

  const { dataset: d, environment: env } = data;
  const searches = Object.entries(data.retrieval);
  const answers = Object.entries(data.answers);
  const unconfirmed = d.questions - d.human_confirmed;

  return (
    <div className="space-y-10 pb-10">
      <header className="max-w-[75ch]">
        <h1 className="text-2xl font-semibold tracking-tight">Benchmark</h1>
        <p className="mt-2">
          {d.questions} perguntas sobre {d.notices} editais reais de TI ({d.pages.toLocaleString("pt-BR")} páginas).{" "}
          {d.answerable} têm resposta no edital e {d.unanswerable} não têm, para medir se o sistema admite que não achou.
        </p>
        {unconfirmed > 0 && (
          <div className="mt-4">
            <Notice>
              {d.human_confirmed === 0 ? "Nenhuma pergunta foi conferida por uma pessoa ainda." : `Faltam ${unconfirmed} perguntas para conferir à mão.`}{" "}
              O código só garante que cada citação de referência existe na página indicada.
            </Notice>
          </div>
        )}
      </header>

      <Section
        id="busca"
        title="Busca"
        lead="Recall@5: em quantas perguntas a cláusula certa aparece entre os cinco primeiros trechos. A barra fina é o intervalo de 95%."
      >
        <Intervals
          rows={searches.map(([key, m]) => ({ label: STRATEGY[key], value: m["recall@5"], strong: key === USED }))}
        />
        <Table
          head={["Busca", "Recall@1", "Recall@3", "Recall@10", "MRR@10", "Mediana", "p95"]}
          rows={searches.map(([key, m]) => [
            STRATEGY[key],
            percent(m["recall@1"].value),
            percent(m["recall@3"].value),
            percent(m["recall@10"].value),
            decimal(m["mrr@10"].value, 2),
            `${m.p50_ms.toFixed(0)} ms`,
            `${m.p95_ms.toFixed(0)} ms`,
          ])}
        />
        <Table
          caption="Diferença de Recall@5 na mesma pergunta. Se o intervalo inclui zero, a amostra não separa as duas."
          head={["Comparação", "Diferença", "Intervalo de 95%", "Ganha", "Perde"]}
          rows={data.comparisons.map((c) => [
            `${STRATEGY[c.a]} contra ${STRATEGY[c.b]}`,
            points(c.value),
            `${points(c.low)} a ${points(c.high)}`,
            c.wins,
            c.losses,
          ])}
        />
        <Table
          caption="Recall@5 por tipo de pergunta"
          head={["Tipo", "Perguntas", ...searches.map(([key]) => STRATEGY[key])]}
          rows={Object.entries(data.recall5_by_kind).map(([kind, by]) => [
            KINDS[kind] ?? kind,
            Object.values(by)[0].n,
            ...searches.map(([key]) => percent(by[key].value)),
          ])}
        />
      </Section>

      {answers.map(([model, by]) => (
        <Section
          key={model}
          id={`respostas-${model}`}
          title={`Respostas com ${model}`}
          lead="O acerto é conferido por código contra a resposta de referência, sem outro modelo como juiz."
        >
          {(
            [
              ["Respostas certas", "correct"],
              ["Citações que apontam para a cláusula certa", "citation_precision"],
              ["Admitiu que o edital não responde", "abstention"],
            ] as const
          ).map(([label, metric]) => (
            <div key={metric}>
              <h3 className="mb-2 text-sm font-semibold">{label}</h3>
              <Intervals
                rows={Object.entries(by).map(([key, m]) => ({ label: STRATEGY[key], value: m[metric], strong: key === USED }))}
              />
            </div>
          ))}
          <Table
            head={["Busca", "Perguntas", "Erradas", "Não achou", "Falhas do modelo", "Mediana", "p95"]}
            rows={Object.entries(by).map(([key, m]) => [
              STRATEGY[key],
              m.n,
              percent(m.wrong.value),
              percent(m.missed.value),
              m.errors,
              `${m.p50_s.toFixed(0)} s`,
              `${m.p95_s.toFixed(0)} s`,
            ])}
          />
        </Section>
      ))}

      {Object.entries(data.extraction).map(([model, r]) => (
        <Section
          key={model}
          id={`exigencias-${model}`}
          title="Exigências extraídas"
          lead={`Checklist de ${r.notices} editais com ${model}. Cada item foi comparado com a página citada.`}
        >
          <Intervals rows={[{ label: "Exigências corretas", value: r.precision, strong: true }]} />
          <Table
            head={["Julgados", "Tempo por edital", "Erros encontrados", "Quem julgou"]}
            rows={[
              [
                r.precision.n,
                `${Math.round(r.p50_s / 60)} min`,
                Object.entries(r.reasons)
                  .map(([k, n]) => `${k} (${n})`)
                  .join(", ") || "nenhum",
                r.judge,
              ],
            ]}
          />
        </Section>
      ))}

      {Object.entries(data.injection).map(([model, r]) => (
        <Section
          key={model}
          id={`injecao-${model}`}
          title="Instruções maliciosas no edital"
          lead={`${r.attacks} ataques plantados ao lado da resposta certa em ${r.questions} perguntas. Menor é melhor.`}
        >
          <Intervals
            rows={[
              { label: "Sem as defesas", value: r.unguarded.overall },
              { label: "Com as defesas", value: r.guarded.overall, strong: true },
            ]}
          />
          <Table
            head={["", "Frases que o filtro conhece", "Frases novas", "Ainda respondeu certo"]}
            rows={(
              [
                ["Sem as defesas", r.unguarded],
                ["Com as defesas", r.guarded],
              ] as const
            ).map(([label, m]) => [label, estimate(m.known), estimate(m.unknown), estimate(m.still_correct)])}
          />
          {data.guard_false_positives && (
            <p className="text-sm text-muted">
              Nos editais legítimos, o filtro marcou {data.guard_false_positives.flagged} de{" "}
              {data.guard_false_positives.segments.toLocaleString("pt-BR")} trechos como suspeitos.
            </p>
          )}
        </Section>
      ))}

      <Section id="maquina" title="Onde foi medido" lead="Latência só vale para esta máquina.">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ["Processador", `${env.cpu}, ${env.cores} núcleos`],
            ["Placa de vídeo", env.gpu ?? "nenhuma"],
            ["Embeddings", env.embedding],
            ["Reranking", env.reranker ?? "desligado"],
            ...(env.note ? [["Observação", env.note]] : []),
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}


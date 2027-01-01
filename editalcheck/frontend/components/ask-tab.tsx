"use client";

import { type FormEvent, useState } from "react";
import { type Answer, type Citation, message, request } from "@/lib/api";
import { Button, Notice, Quote, Tag } from "./ui";

const REASONS: Record<string, string> = {
  sem_trechos: "Nenhum trecho do edital tem relação com a pergunta.",
  modelo_nao_encontrou: "Os trechos mais próximos não respondem à pergunta.",
  sem_evidencia: "O modelo respondeu sem apontar um trecho, então a resposta foi descartada.",
  numero_sem_apoio: "A resposta tinha um número que não está no edital, então foi descartada.",
};
const EXAMPLES = [
  "Qual o quantitativo mínimo exigido nos atestados?",
  "Qual o prazo de entrega?",
  "Exige visita técnica?",
];
type Entry = { question: string; answer?: Answer; error?: string };

export function AskTab({
  noticeId,
  versionId,
  onOpen,
  active,
}: {
  noticeId: string;
  versionId: string;
  onOpen: (c: Citation) => void;
  active?: Citation;
}) {
  const [question, setQuestion] = useState("");
  const [strategy, setStrategy] = useState("hybrid");
  const [entries, setEntries] = useState<Entry[]>([]);
  const busy = entries.some((e) => !e.answer && !e.error);

  async function ask(text: string) {
    if (busy || text.trim().length < 3) return;
    setQuestion("");
    setEntries((all) => [{ question: text }, ...all]);
    const finish = (patch: Partial<Entry>) =>
      setEntries((all) => all.map((e, i) => (i === 0 ? { ...e, ...patch } : e)));
    try {
      const json = { question: text, strategy, version_id: versionId };
      const answer = await request<Answer>(`/notices/${noticeId}/ask`, { method: "POST", json });
      finish({ answer });
      if (answer.citations[0]) onOpen(answer.citations[0]);
    } catch (e) {
      finish({ error: message(e) });
    }
  }

  return (
    <div className="space-y-5">
      <form
        className="space-y-3 rounded-lg border border-line bg-surface p-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <label htmlFor="question" className="block text-sm font-medium">
          Pergunta sobre este edital
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="question"
            className="field min-w-52 flex-1"
            value={question}
            maxLength={500}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button type="submit" variant="primary" disabled={busy || question.trim().length < 3}>
            Perguntar
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">Busca</span>
          <select
            className="field w-auto"
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
          >
            <option value="hybrid">Híbrida com reordenação</option>
            <option value="vector">Só vetorial</option>
            <option value="text">Só textual</option>
          </select>
        </label>
        {!entries.length && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <Button key={e} className="font-normal!" onClick={() => void ask(e)}>
                {e}
              </Button>
            ))}
          </div>
        )}
      </form>
      <ul className="space-y-4">
        {entries.map((e, i) => (
          <li key={entries.length - i} className="rounded-lg border border-line bg-surface p-4">
            <h3 className="font-medium">{e.question}</h3>
            {!e.answer && !e.error && (
              <p role="status" className="mt-2 text-sm text-muted">
                Buscando trechos e conferindo a resposta. Em CPU pode levar mais de um minuto.
              </p>
            )}
            {e.error && (
              <div className="mt-2">
                <Notice tone="bad">{e.error}</Notice>
              </div>
            )}
            {e.answer && (
              <div className="mt-2 space-y-3">
                {e.answer.found ? (
                  <p>{e.answer.answer}</p>
                ) : (
                  <p>
                    <Tag tone="warn">Não encontrado</Tag> {REASONS[e.answer.reason ?? ""]}
                  </p>
                )}
                {e.answer.warnings.map((w) => (
                  <Notice key={w}>{w}</Notice>
                ))}
                {e.answer.citations.map((c) => (
                  <Quote
                    key={`${c.document_id}-${c.page}-${c.start}`}
                    citation={c}
                    onOpen={onOpen}
                    active={active?.start === c.start && active.page === c.page}
                  />
                ))}
                <p className="text-[13px] text-muted tabular-nums">
                  Busca em {Math.round(e.answer.timings.retrieve_s * 1000)} ms
                  {e.answer.timings.generate_s && `, resposta em ${e.answer.timings.generate_s.toFixed(1)} s`}
                </p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

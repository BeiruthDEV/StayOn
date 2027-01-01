"use client";

import { type FormEvent, useState } from "react";
import { type Change, type Citation, type Deadline, type Diff, type Notice as NoticeData, formatDate, place } from "@/lib/api";
import { request } from "@/lib/api";
import { useApi, useJob } from "@/lib/hooks";
import { Button, Empty, Loading, Notice, Progress, Quote, Tag } from "./ui";

export function DeadlinesTab({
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
  const { data, error, loading } = useApi<{ items: Deadline[]; warnings: string[] }>(
    `/notices/${noticeId}/deadlines?version_id=${versionId}`,
  );
  if (loading) return <Loading />;
  if (error || !data) return <Notice tone="bad">{error}</Notice>;
  const kinds = [...new Set(data.items.map((d) => d.label))];
  return (
    <div className="space-y-4">
      {data.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}
      {!kinds.length && <Empty title="Nenhum prazo encontrado">Confira o documento original.</Empty>}
      <dl className="divide-y divide-line rounded-lg border border-line bg-surface">
        {kinds.map((kind) => (
          <div key={kind} className="grid gap-x-6 gap-y-1 p-4 md:grid-cols-[190px_minmax(0,1fr)]">
            <dt className="text-sm font-medium text-muted">{kind}</dt>
            <dd className="space-y-3">
              {data.items
                .filter((d) => d.label === kind)
                .map((d, i) => (
                  <div key={i}>
                    <p className="mb-1 font-semibold tabular-nums">
                      {d.value} {d.source === "pncp" && <Tag tone="accent">Dado oficial do PNCP</Tag>}
                    </p>
                    {d.citation && (
                      <Quote citation={d.citation} onOpen={onOpen} active={active?.start === d.citation.start && active.page === d.citation.page} />
                    )}
                  </div>
                ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">
        Prazos do documento são achados por regras e podem estar incompletos. A lista não substitui a leitura.
      </p>
    </div>
  );
}

const KIND = { added: ["Incluída", "ok"], removed: ["Removida", "bad"], changed: ["Alterada", "warn"] } as const;
const TAGS: Record<string, string> = {
  prazo: "Prazo",
  valor: "Valor",
  quantidade: "Quantidade",
  habilitacao: "Habilitação",
  redacao: "Redação",
};

export function VersionsTab({
  notice,
  onOpen,
  onImported,
}: {
  notice: NoticeData;
  onOpen: (c: Citation) => void;
  onImported: () => void;
}) {
  const byVersion = notice.versions.length > 1;
  const last = notice.versions[notice.versions.length - 1];
  const options = byVersion
    ? notice.versions.map((v) => ({ id: v.id, label: `Versão ${v.number}, de ${formatDate(v.captured_at)}` }))
    : last.documents.map((d) => ({ id: d.id, label: d.title }));
  // Muitos órgãos anexam o retificado ao lado do original, sem abrir versão nova no PNCP.
  const replaced = last.documents.find((d) => d.status === "superseded" && d.superseded_by);
  const [before, setBefore] = useState(byVersion ? options[options.length - 2].id : (replaced?.id ?? ""));
  const [after, setAfter] = useState(byVersion ? options[options.length - 1].id : (replaced?.superseded_by ?? ""));
  const [onlyFacts, setOnlyFacts] = useState(false);
  const ready = before && after && before !== after;
  const path = byVersion ? `/notices/${notice.id}/diff` : "/documents/diff";
  const { data, error, loading } = useApi<Diff>(ready ? `${path}?before=${before}&after=${after}` : null);
  const { job, error: jobError, start, running } = useJob(onImported);

  const isFact = (c: Change) => c.tags.some((t) => t === "prazo" || t === "valor" || t === "quantidade");
  const changes = data?.changes.filter((c) => !onlyFacts || isFact(c)) ?? [];

  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    body.set("subject", notice.subject.slice(0, 500));
    body.set("notice_id", notice.id);
    void start(() => request("/notices/upload", { method: "POST", body }));
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-line bg-surface p-4 text-sm sm:grid-cols-2">
        {!byVersion && (
          <p className="text-muted sm:col-span-2">
            {replaced
              ? "O órgão publicou o edital original e o retificado na mesma versão. Eles já estão selecionados."
              : "Só há uma versão importada. Se o original e o retificado estão entre os arquivos, escolha os dois."}
          </p>
        )}
        {(
          [
            ["Antes", before, setBefore],
            ["Depois", after, setAfter],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label}>
            <span className="mb-1 block font-medium">{label}</span>
            <select className="field" value={value} onChange={(e) => set(e.target.value)}>
              {!byVersion && <option value="">Escolha um arquivo</option>}
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          {notice.pncp_id && (
            <Button
              disabled={running}
              onClick={() =>
                start(() => request("/notices/import", { method: "POST", json: { reference: notice.pncp_id } }))
              }
            >
              Procurar retificação no PNCP
            </Button>
          )}
          <details className="w-full">
            <summary className="font-semibold text-accent">Enviar arquivo retificado</summary>
            <form onSubmit={upload} className="mt-2 flex flex-wrap gap-2">
              <input aria-label="Arquivos da nova versão" name="files" type="file" multiple required accept=".pdf,.docx,.zip" className="field flex-1" />
              <Button type="submit" disabled={running}>
                Enviar
              </Button>
            </form>
          </details>
        </div>
      </div>
      {job && <Progress job={job} />}
      {jobError && <Notice tone="bad">{jobError}</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      {ready && loading && <Loading label="Comparando cláusulas" />}
      {data && (
        <>
          {data.broken_citations.length > 0 && (
            <Notice tone="bad">
              <p className="font-semibold">Exigências já levantadas cujo trecho mudou ou sumiu:</p>
              <ul className="mt-1 list-disc pl-5">
                {data.broken_citations.map((b) => (
                  <li key={b.requirement_id}>{b.title}</li>
                ))}
              </ul>
            </Notice>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p>
              <strong>{data.changes.length}</strong> alterações, {data.unchanged} cláusulas iguais
              {data.renumbered > 0 && ` (${data.renumbered} só renumeradas)`}
            </p>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4" checked={onlyFacts} onChange={(e) => setOnlyFacts(e.target.checked)} />
              Só prazo, valor e quantidade
            </label>
          </div>
          {!changes.length && <Empty title="Nenhuma alteração com esse filtro" />}
          <ul className="space-y-2">
            {changes.map((c, i) => (
              <li key={i} className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-2 flex flex-wrap items-center gap-1">
                  <Tag tone={KIND[c.kind][1]}>{KIND[c.kind][0]}</Tag>
                  {c.tags.map((t) => (
                    <Tag key={t}>{TAGS[t] ?? t}</Tag>
                  ))}
                  <span className="ml-auto flex gap-3 text-sm">
                    {[c.before, c.after].map(
                      (side, n) =>
                        side && (
                          <button key={n} type="button" className="py-1 font-semibold text-accent hover:underline" onClick={() => onOpen(side)}>
                            {n ? "depois" : "antes"}, {place(side)}
                          </button>
                        ),
                    )}
                  </span>
                </div>
                <p className="font-quote leading-snug">
                  {c.kind === "changed"
                    ? c.words.map((w, n) =>
                        w.op === "equal" ? (
                          <span key={n}>{w.text}</span>
                        ) : w.op === "added" ? (
                          <ins key={n} className="rounded-sm bg-ok-soft text-ok no-underline">{w.text}</ins>
                        ) : (
                          <del key={n} className="rounded-sm bg-bad-soft text-bad">{w.text}</del>
                        ),
                      )
                    : (c.after ?? c.before)?.quote}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function FilesTab({ notice, onOpen }: { notice: NoticeData; onOpen: (documentId: string) => void }) {
  return (
    <div className="space-y-5">
      {[...notice.versions].reverse().map((v) => (
        <section key={v.id} aria-label={`Versão ${v.number}`}>
          <h2 className="mb-2 font-semibold">
            Versão {v.number} <span className="font-normal text-muted">importada em {formatDate(v.captured_at)}</span>
          </h2>
          {v.warnings.map((w) => (
            <div key={w} className="mb-2">
              <Notice>{w}</Notice>
            </div>
          ))}
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {v.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-52">
                  <p className="font-medium break-words">
                    {d.title} {d.status !== "active" && <Tag tone="warn">Fora da análise</Tag>}
                  </p>
                  <p className="text-sm text-muted tabular-nums">
                    {d.kind && `${d.kind} · `}
                    {d.page_count} {d.paginated ? "páginas" : "blocos"} · {(d.size_bytes / 1e6).toFixed(1).replace(".", ",")} MB
                  </p>
                  {d.status !== "active" && (
                    <p className="text-sm text-muted">
                      {d.status === "auxiliary"
                        ? "Parece não fazer parte do edital (estudo, parecer ou aviso)."
                        : `Substituído por ${v.documents.find((x) => x.id === d.superseded_by)?.title ?? "outro arquivo"}.`}
                    </p>
                  )}
                </div>
                {v.id === notice.versions[notice.versions.length - 1].id && (
                  <Button onClick={() => onOpen(d.id)}>Abrir</Button>
                )}
                <a className="text-sm font-semibold text-accent hover:underline" href={`/api/documents/${d.id}/file`}>
                  Baixar
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

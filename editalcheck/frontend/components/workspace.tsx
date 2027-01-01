"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Citation, type Notice as NoticeData, formatDate, formatMoney } from "@/lib/api";
import { useApi, useWide } from "@/lib/hooks";
import { AskTab } from "./ask-tab";
import { ChecklistTab } from "./checklist-tab";
import { DocumentPane, type Target } from "./document-pane";
import { DeadlinesTab, FilesTab, VersionsTab } from "./other-tabs";
import { Loading, Notice } from "./ui";

const TABS = [
  ["checklist", "Checklist"],
  ["prazos", "Prazos"],
  ["perguntar", "Perguntar"],
  ["versoes", "Versões"],
  ["arquivos", "Arquivos"],
] as const;

export function Workspace({ id }: { id: string }) {
  const { data: notice, error, reload } = useApi<NoticeData>(`/notices/${id}`);
  const router = useRouter();
  const params = useSearchParams();
  const tab = TABS.find(([key]) => key === params.get("aba"))?.[0] ?? "checklist";
  const [target, setTarget] = useState<Target | null>(null);
  // No computador o documento fica ao lado. No celular ele abre por cima, em um diálogo.
  const wide = useWide();
  const sheet = useRef<HTMLDialogElement>(null);
  const open = (t: Target) => {
    setTarget(t);
    if (!wide && !sheet.current?.open) sheet.current?.showModal();
  };
  const openCitation = (c: Citation) => open({ documentId: c.document_id, page: c.page, citation: c });

  useEffect(() => {
    if (notice) document.title = `${notice.subject.slice(0, 60)} · EditalCheck`;
  }, [notice]);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!notice) return <Loading />;

  const last = notice.versions[notice.versions.length - 1];
  const version = notice.versions.find((v) => `${v.number}` === params.get("versao")) ?? last;
  const go = (key: string, number: number) => {
    const query = new URLSearchParams({ aba: key });
    if (number !== last.number) query.set("versao", `${number}`);
    router.replace(`/editais/${id}?${query}`, { scroll: false });
  };
  const documents = notice.versions.flatMap((v) => v.documents);
  const pane = (
    <DocumentPane documents={documents} target={target} onNavigate={setTarget} onClose={() => sheet.current?.close()} />
  );
  const props = { onOpen: openCitation, active: target?.citation };

  return (
    <>
      <header className="mb-5">
        <h1 className="line-clamp-3 max-w-[90ch] text-xl font-semibold tracking-tight">{notice.subject}</h1>
        <p className="mt-1 text-muted">
          {notice.buyer_name}
          {notice.state && `, ${notice.city}/${notice.state}`}
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {[
            ["Encerramento", notice.proposals_close_at ? formatDate(notice.proposals_close_at) : "Não informado"],
            ["Valor estimado", notice.estimated_value ? formatMoney(notice.estimated_value) : "Não informado"],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
          <div>
            <dt className="text-muted">Versão</dt>
            <dd className="font-semibold tabular-nums">
              {notice.versions.length > 1 ? (
                <select
                  aria-label="Versão do edital"
                  className="-ml-1 rounded border border-[#a9b5b0] bg-surface px-1 py-0.5"
                  value={version.number}
                  onChange={(e) => go(tab, Number(e.target.value))}
                >
                  {notice.versions.map((v) => (
                    <option key={v.id} value={v.number}>
                      {v.number}
                      {v.id === last.id ? " (atual)" : ""}
                    </option>
                  ))}
                </select>
              ) : (
                version.number
              )}
            </dd>
          </div>
          {notice.source_url && (
            <div>
              <dt className="text-muted">PNCP</dt>
              <dd>
                <a className="font-semibold text-accent hover:underline" href={notice.source_url} target="_blank" rel="noreferrer">
                  {notice.pncp_id}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,46%)]">
        <div className="min-w-0">
          <nav aria-label="Seções do edital" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-current={tab === key ? "page" : undefined}
                onClick={() => go(key, version.number)}
                className={`min-h-11 border-b-2 px-3 text-sm font-semibold whitespace-nowrap ${tab === key ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          {tab === "checklist" && (
            <ChecklistTab key={version.id} version={version} outdated={version.id !== last.id} onChanged={() => void reload()} {...props} />
          )}
          {tab === "prazos" && <DeadlinesTab noticeId={id} versionId={version.id} {...props} />}
          {/* Fica montada para não perder as respostas ao trocar de aba. */}
          <div hidden={tab !== "perguntar"}>
            <AskTab key={version.id} noticeId={id} versionId={version.id} {...props} />
          </div>
          {tab === "versoes" && (
            <VersionsTab key={last.id} notice={notice} onOpen={openCitation} onImported={() => void reload()} />
          )}
          {tab === "arquivos" && (
            <FilesTab notice={notice} onOpen={(documentId) => open({ documentId, page: 1 })} />
          )}
        </div>
        <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] overflow-hidden rounded-lg border border-line bg-surface lg:block [&>div]:m-6">
          {wide && pane}
        </aside>
      </div>
      <dialog
        ref={sheet}
        aria-label="Documento original"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-surface lg:hidden"
      >
        {!wide && pane}
      </dialog>
    </>
  );
}

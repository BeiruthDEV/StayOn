"use client";

import { useEffect, useRef, useState } from "react";
import type { Citation, DocumentInfo } from "@/lib/api";
import { place } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { Button, Empty, Loading, Notice } from "./ui";

export type Target = { documentId: string; page: number; citation?: Citation };

/** O original, com o trecho citado marcado. É aqui que a pessoa confere o que o sistema afirmou. */
export function DocumentPane({
  documents,
  target,
  onNavigate,
  onClose,
}: {
  documents: DocumentInfo[];
  target: Target | null;
  onNavigate: (t: Target) => void;
  onClose: () => void;
}) {
  const document = documents.find((d) => d.id === target?.documentId);
  if (!target || !document)
    return (
      <Empty title="Nenhum trecho aberto">Toque em uma citação para ver a página original do edital.</Empty>
    );

  const c = target.citation?.page === target.page ? target.citation : undefined;
  const go = (page: number) => onNavigate({ ...target, page });
  return (
    <section aria-label="Documento original" className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-sm">
        <p className="min-w-0 flex-1 truncate font-medium" title={document.title}>
          {document.title}
        </p>
        <Button variant="quiet" aria-label="Página anterior" disabled={target.page <= 1} onClick={() => go(target.page - 1)}>
          ‹
        </Button>
        <span className="whitespace-nowrap tabular-nums">
          {place({ page: target.page, paginated: document.paginated })} de {document.page_count}
        </span>
        <Button
          variant="quiet"
          aria-label="Próxima página"
          disabled={target.page >= document.page_count}
          onClick={() => go(target.page + 1)}
        >
          ›
        </Button>
        <Button className="lg:hidden" variant="quiet" onClick={onClose}>
          Fechar
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-[#dfe4e2] p-3">
        {document.paginated ? (
          <PageImage key={`${document.id}-${target.page}`} documentId={document.id} page={target.page} citation={c} />
        ) : (
          <PageText key={`${document.id}-${target.page}`} documentId={document.id} page={target.page} citation={c} />
        )}
      </div>
    </section>
  );
}

function PageImage({ documentId, page, citation }: { documentId: string; page: number; citation?: Citation }) {
  const base = `/documents/${documentId}/pages/${page}`;
  const { data } = useApi<{ rects: number[][] }>(
    citation ? `${base}/highlight?start=${citation.start}&end=${citation.end}` : null,
  );
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const first = useRef<HTMLDivElement>(null);
  const rects = data?.rects ?? [];

  useEffect(() => {
    if (state === "ready" && rects.length) first.current?.scrollIntoView({ block: "center" });
  }, [state, rects.length]);

  return (
    <>
      {citation && data && !rects.length && (
        <div className="mb-3">
          <Notice>Não foi possível marcar o trecho na imagem. Procure por: “{citation.quote}”</Notice>
        </div>
      )}
      {state === "loading" && <Loading label="Abrindo a página" />}
      {state === "failed" && <Notice tone="bad">A imagem desta página não pôde ser gerada.</Notice>}
      <div className={`relative mx-auto max-w-[900px] bg-white ${state === "ready" ? "" : "invisible h-0"}`}>
        {/* Imagem gerada pela própria API, sem otimização a fazer. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api${base}/image`}
          alt={`Página ${page} do documento`}
          className="block w-full"
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
        />
        {rects.map(([x0, y0, x1, y1], i) => (
          <div
            key={i}
            ref={i === 0 ? first : undefined}
            data-testid="marker"
            className="marker absolute scroll-my-24"
            style={{
              left: `${x0 * 100 - 0.3}%`,
              top: `${y0 * 100 - 0.15}%`,
              width: `${(x1 - x0) * 100 + 0.6}%`,
              height: `${(y1 - y0) * 100 + 0.3}%`,
            }}
          />
        ))}
      </div>
    </>
  );
}

function PageText({ documentId, page, citation }: { documentId: string; page: number; citation?: Citation }) {
  const { data, error } = useApi<{ text: string }>(`/documents/${documentId}/pages/${page}`);
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Loading />;
  const [start, end] = citation ? [citation.start, citation.end] : [0, 0];
  return (
    <div className="mx-auto max-w-[900px] bg-white p-6 font-quote whitespace-pre-wrap">
      {data.text.slice(0, start)}
      <mark className="marker">{data.text.slice(start, end)}</mark>
      {data.text.slice(end)}
    </div>
  );
}

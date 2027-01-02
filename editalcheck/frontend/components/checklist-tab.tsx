"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Checklist,
  type Citation,
  type Requirement,
  type RequirementStatus,
  type Version,
  formatDate,
  message,
  request,
} from "@/lib/api";
import { useApi, useJob, useReviewer } from "@/lib/hooks";
import { Button, Empty, Loading, Notice, Progress, Quote, Tag } from "./ui";

type Category = { key: string; label: string };
const FLAGS: Record<string, string> = {
  citacao_corrigida: "O modelo apontou outro trecho e a citação foi corrigida. Confira com atenção",
  titulo_literal: "O título do modelo não era fiel ao trecho, então vale o texto do edital",
};

export function ChecklistTab({
  version,
  outdated,
  onOpen,
  active,
  onChanged,
}: {
  version: Version;
  outdated: boolean;
  onOpen: (c: Citation) => void;
  active?: Citation;
  onChanged: () => void;
}) {
  const { data, error, loading, reload } = useApi<Checklist | null>(`/versions/${version.id}/checklist`);
  const { data: categories } = useApi<Category[]>("/categories");
  const [reviewer, setReviewer] = useReviewer();
  const [failure, setFailure] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const refresh = async () => {
    await reload();
    onChanged();
  };
  const generation = useJob(() => void refresh());
  const items = data?.requirements ?? [];
  const locked = data?.status === "approved";
  const pending = items.filter((r) => r.status === "pending").length;
  const named = reviewer.trim().length > 1;

  const generate = () =>
    generation.start(() => request(`/versions/${version.id}/checklist`, { method: "POST" }));

  async function act(work: () => Promise<unknown>) {
    setFailure(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      setFailure(message(e));
    }
  }
  const patch = (r: Requirement, changes: Partial<Requirement>) =>
    act(() => request(`/requirements/${r.id}`, { method: "PATCH", json: { actor: reviewer, ...changes } }));

  function select(index: number) {
    const next = Math.min(Math.max(index, 0), items.length - 1);
    setCurrent(next);
    if (items[next]?.citations[0]) onOpen(items[next].citations[0]);
    document.getElementById(`item-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  // O efeito registra o atalho uma vez e lê sempre o estado mais novo.
  const onKey = useRef<(key: string) => void>(() => {});
  useEffect(() => {
    onKey.current = (key) => {
      if (key === "j") select(current + 1);
      if (key === "k") select(current - 1);
      if (!named || locked || !items[current]) return;
      if (key === "a") void patch(items[current], { status: "accepted" }).then(() => select(current + 1));
      if (key === "r") void patch(items[current], { status: "rejected" }).then(() => select(current + 1));
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) onKey.current(e.key);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  if (loading) return <Loading />;
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data)
    return (
      <div className="space-y-4">
        {generation.job ? (
          <Progress job={generation.job} />
        ) : (
          <Empty title="Checklist ainda não gerado">
            <p>
              O modelo lê os trechos de cada tema e propõe as exigências com a citação. Em CPU isso leva alguns
              minutos.
            </p>
            <Button variant="primary" className="mt-4" onClick={generate}>
              Gerar checklist
            </Button>
          </Empty>
        )}
        {generation.error && <Notice tone="bad">{generation.error}</Notice>}
      </div>
    );

  const trace = data.trace.categories ?? [];
  const label = (key: string) => categories?.find((c) => c.key === key)?.label ?? key;
  const failed = trace.filter((t) => t.error);
  const empty = trace.filter((t) => !t.items && !t.error);
  const suspicious = [...new Set(trace.flatMap((t) => t.suspicious_pages ?? []))];
  const unsupported = trace.flatMap((t) => t.unsupported ?? []);
  const groups = [...new Set(items.map((r) => r.category))];

  return (
    <div className="space-y-5">
      {outdated && (
        <Notice>Este checklist é da versão {version.number}, e já existe uma mais nova. Veja a aba Versões.</Notice>
      )}
      <div className="rounded-lg border border-line bg-surface p-4">
        {locked ? (
          <p>
            <Tag tone="ok">Aprovado</Tag> por <strong>{data.approved_by}</strong> em{" "}
            {data.approved_at && formatDate(data.approved_at)}.
          </p>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1 text-sm">
              <span className="mb-1 block font-medium">Quem está revisando</span>
              <input
                className="field"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                placeholder="Seu nome"
              />
            </label>
            <Button
              variant="primary"
              disabled={pending > 0 || !named || !items.length}
              onClick={() =>
                act(() => request(`/checklists/${data.id}/approve`, { method: "POST", json: { actor: reviewer } }))
              }
            >
              {pending ? `Faltam ${pending} decisões` : "Aprovar checklist"}
            </Button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <a className="font-semibold text-accent hover:underline" href={`/api/checklists/${data.id}/export.md`}>
            Baixar em Markdown
          </a>
          <a className="font-semibold text-accent hover:underline" href={`/api/checklists/${data.id}/export.csv`}>
            Baixar em CSV
          </a>
          {!locked && (
            <span className="hidden lg:inline">Teclado: J e K navegam, A aceita, R rejeita</span>
          )}
        </div>
      </div>
      {failure && <Notice tone="bad">{failure}</Notice>}
      {failed.length > 0 && (
        <Notice tone="bad">
          O modelo falhou em: {failed.map((t) => label(t.category)).join(", ")}. Esses temas precisam de leitura
          manual.
        </Notice>
      )}
      {suspicious.length > 0 && (
        <Notice>
          Há texto dirigido a sistemas automáticos na página {suspicious.join(", ")}. Ele foi ignorado. Confira no
          original.
        </Notice>
      )}
      {empty.length > 0 && (
        <Notice>
          Nada encontrado em: {empty.map((t) => label(t.category)).join(", ")}. Confirme no edital antes de concluir
          que não há exigência.
        </Notice>
      )}

      {unsupported.length > 0 && (
        <details className="rounded-md bg-sunken px-4 py-3 text-sm">
          <summary className="font-semibold">
            {unsupported.length === 1 ? "1 item descartado" : `${unsupported.length} itens descartados`} por falta de
            trecho que o sustente
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            {unsupported.map((title, i) => (
              <li key={i}>{title}</li>
            ))}
          </ul>
        </details>
      )}

      {groups.map((g) => (
        <section key={g} aria-labelledby={`grupo-${g}`}>
          <h2 id={`grupo-${g}`} className="mb-2 font-semibold">
            {label(g)}
          </h2>
          <ul className="space-y-2">
            {items.map(
              (r, i) =>
                r.category === g && (
                  <Item
                    key={r.id}
                    id={`item-${i}`}
                    requirement={r}
                    selected={i === current}
                    editable={named && !locked}
                    active={active}
                    onOpen={(c) => {
                      setCurrent(i);
                      onOpen(c);
                    }}
                    onPatch={(changes) => patch(r, changes)}
                  />
                ),
            )}
          </ul>
        </section>
      ))}
      {!locked && categories && (
        <AddRequirement
          categories={categories}
          version={version}
          disabled={!named}
          onAdd={(json) =>
            act(() =>
              request(`/checklists/${data.id}/requirements`, { method: "POST", json: { actor: reviewer, ...json } }),
            )
          }
        />
      )}
      {generation.job && <Progress job={generation.job} />}
      {generation.error && <Notice tone="bad">{generation.error}</Notice>}
      <Button disabled={generation.running} onClick={generate}>
        Gerar outro rascunho
      </Button>
    </div>
  );
}

function Item({
  id,
  requirement: r,
  selected,
  editable,
  active,
  onOpen,
  onPatch,
}: {
  id: string;
  requirement: Requirement;
  selected: boolean;
  editable: boolean;
  active?: Citation;
  onOpen: (c: Citation) => void;
  onPatch: (changes: Partial<Requirement>) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const decide = (status: RequirementStatus) => onPatch({ status: r.status === status ? "pending" : status });
  return (
    <li
      id={id}
      className={`scroll-my-4 rounded-lg border bg-surface p-4 ${selected ? "border-accent" : "border-line"} ${r.status === "rejected" ? "text-muted" : ""}`}
    >
      {editing ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const changes = {
              title: String(form.get("title")),
              note: String(form.get("note")).trim() || null,
              mandatory: form.get("mandatory") === "on",
            };
            void onPatch(changes).then(() => setEditing(false));
          }}
        >
          <input name="title" aria-label="Exigência" className="field" defaultValue={r.title} required />
          <textarea
            name="note"
            aria-label="Observação"
            placeholder="Observação"
            className="field"
            rows={2}
            defaultValue={r.note ?? ""}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="mandatory" defaultChecked={r.mandatory} className="size-4" /> Obrigatória
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="primary">
              Salvar
            </Button>
            <Button variant="quiet" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className={`min-w-0 flex-1 basis-60 font-medium ${r.status === "rejected" ? "line-through" : ""}`}>
              {r.title}
            </h3>
            <div className="flex gap-1">
              {!r.mandatory && <Tag>Condicional</Tag>}
              {r.origin === "human" && <Tag tone="accent">Incluída à mão</Tag>}
              {r.edited && <Tag>Editada</Tag>}
            </div>
          </div>
          {r.flags.map((f) => (
            <p key={f} className="mt-1 text-sm font-medium text-warn">
              {FLAGS[f] ?? f}
            </p>
          ))}
          <div className="mt-2 space-y-1">
            {r.citations.map((c) => (
              <Quote
                key={`${c.document_id}-${c.page}-${c.start}`}
                citation={c}
                onOpen={onOpen}
                active={active?.document_id === c.document_id && active.page === c.page && active.start === c.start}
              />
            ))}
          </div>
          {r.note && <p className="mt-2 text-sm">Observação: {r.note}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              disabled={!editable}
              aria-pressed={r.status === "accepted"}
              className={r.status === "accepted" ? "border-ok! bg-ok-soft! text-ok!" : ""}
              onClick={() => decide("accepted")}
            >
              {r.status === "accepted" ? "Aceita" : "Aceitar"}
            </Button>
            <Button
              disabled={!editable}
              aria-pressed={r.status === "rejected"}
              className={r.status === "rejected" ? "border-bad! bg-bad-soft! text-bad!" : ""}
              onClick={() => decide("rejected")}
            >
              {r.status === "rejected" ? "Rejeitada" : "Rejeitar"}
            </Button>
            <Button variant="quiet" disabled={!editable} onClick={() => setEditing(true)}>
              Editar
            </Button>
            {r.reviewed_by && <span className="text-[13px] text-muted">por {r.reviewed_by}</span>}
          </div>
        </>
      )}
    </li>
  );
}

function AddRequirement({
  categories,
  version,
  disabled,
  onAdd,
}: {
  categories: Category[];
  version: Version;
  disabled: boolean;
  onAdd: (json: Record<string, unknown>) => Promise<void>;
}) {
  return (
    <details className="rounded-lg border border-line bg-surface p-4">
      <summary className="text-sm font-semibold text-accent">Incluir exigência que faltou</summary>
      <form
        className="mt-3 grid gap-3 text-sm sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = Object.fromEntries(new FormData(e.currentTarget));
          void onAdd({ ...form, page: Number(form.page) });
        }}
      >
        <label className="sm:col-span-2">
          <span className="mb-1 block font-medium">Exigência</span>
          <input name="title" className="field" required minLength={3} />
        </label>
        <label>
          <span className="mb-1 block font-medium">Tema</span>
          <select name="category" className="field">
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block font-medium">Página</span>
          <input name="page" type="number" min={1} className="field" required />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block font-medium">Documento</span>
          <select name="document_id" className="field">
            {version.documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block font-medium">Trecho copiado do edital</span>
          <textarea name="quote" className="field font-quote" rows={3} required minLength={8} />
        </label>
        <Button type="submit" disabled={disabled} className="sm:col-span-2">
          Conferir trecho e incluir
        </Button>
      </form>
    </details>
  );
}

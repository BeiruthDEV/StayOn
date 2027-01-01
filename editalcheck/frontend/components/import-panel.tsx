"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { type PncpItem, formatDate, message, request } from "@/lib/api";
import { useJob } from "@/lib/hooks";
import { Button, Notice, Progress } from "./ui";

const STATES = "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split(" ");
type Result = { items: PncpItem[]; scanned: number; pages_read: number; pages: number };

export function ImportPanel() {
  const router = useRouter();
  const { job, error, start, running } = useJob((r) => router.push(`/editais/${r.notice_id}`));
  const [reference, setReference] = useState("");
  const [found, setFound] = useState<Result | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const importNotice = (value: string) =>
    start(() => request("/notices/import", { method: "POST", json: { reference: value } }));

  async function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const query = new URLSearchParams({ term: String(form.get("term")), days: String(form.get("days")) });
    if (form.get("state")) query.set("state", String(form.get("state")));
    setSearching(true);
    setSearchError(null);
    try {
      setFound(await request<Result>(`/pncp/search?${query}`));
    } catch (err) {
      setFound(null);
      setSearchError(message(err));
    } finally {
      setSearching(false);
    }
  }

  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    void start(() => request("/notices/upload", { method: "POST", body }));
  }

  return (
    <section aria-labelledby="importar" className="rounded-lg border border-line bg-surface p-5">
      <h2 id="importar" className="text-lg font-semibold">
        Importar edital
      </h2>
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void importNotice(reference);
        }}
      >
        <label htmlFor="reference" className="mb-1 block text-sm font-medium">
          Link ou número de controle do PNCP
        </label>
        <div className="flex gap-2">
          <input
            id="reference"
            className="field"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="00394460005887-1-000021/2026"
            required
          />
          <Button type="submit" variant="primary" disabled={running}>
            Importar
          </Button>
        </div>
      </form>
      <div className="mt-3 empty:hidden">
        {job && <Progress job={job} />}
        {error && <Notice tone="bad">{error}</Notice>}
      </div>

      <details className="mt-4 border-t border-line pt-3">
        <summary className="py-1 text-sm font-semibold text-accent">Procurar no PNCP</summary>
        <form onSubmit={search} className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <label className="col-span-2">
            <span className="mb-1 block font-medium">Palavras do objeto</span>
            <input name="term" className="field" defaultValue="software" required />
          </label>
          <label>
            <span className="mb-1 block font-medium">Estado</span>
            <select name="state" className="field" defaultValue="">
              <option value="">Todos</option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block font-medium">Publicados há</span>
            <select name="days" className="field" defaultValue="3">
              <option value="1">1 dia</option>
              <option value="3">3 dias</option>
              <option value="7">7 dias</option>
              <option value="15">15 dias</option>
            </select>
          </label>
          <Button type="submit" className="col-span-2" disabled={searching}>
            {searching ? "Procurando…" : "Procurar pregões eletrônicos"}
          </Button>
        </form>
        <div className="mt-3 text-sm">
          {searchError && <Notice tone="bad">{searchError}</Notice>}
          {found && (
            <p className="text-muted">
              {found.items.length} de {found.scanned} pregões lidos ({found.pages_read} de {found.pages} páginas do
              PNCP). {found.pages > found.pages_read && "Filtre por estado para cobrir mais."}
            </p>
          )}
          <ul className="mt-2 max-h-96 divide-y divide-line overflow-auto">
            {found?.items.map((n) => (
              <li key={n.pncp_id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-3">{n.subject}</p>
                  <p className="text-[13px] text-muted">
                    {n.buyer_name} {n.state && `· ${n.city}/${n.state}`}
                    {n.proposals_close_at && ` · até ${formatDate(n.proposals_close_at)}`}
                  </p>
                </div>
                <Button disabled={running} onClick={() => importNotice(n.pncp_id)}>
                  Importar
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <details className="mt-2 border-t border-line pt-3">
        <summary className="py-1 text-sm font-semibold text-accent">Enviar arquivos</summary>
        <form onSubmit={upload} className="mt-3 space-y-3 text-sm">
          <label className="block">
            <span className="mb-1 block font-medium">Objeto</span>
            <input name="subject" className="field" required minLength={3} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Órgão (opcional)</span>
            <input name="buyer_name" className="field" />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">PDF, DOCX ou ZIP</span>
            <input name="files" type="file" multiple required accept=".pdf,.docx,.zip" className="field" />
          </label>
          <Button type="submit" disabled={running}>
            Enviar e indexar
          </Button>
        </form>
      </details>
    </section>
  );
}

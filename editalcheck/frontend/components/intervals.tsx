import type { ReactNode } from "react";
import { type Estimate, percent } from "@/lib/benchmark";

/** Ponto com intervalo de 95% numa régua de 0 a 100%. Os valores vão escritos ao lado de cada linha. */
export function Intervals({ rows }: { rows: { label: string; value: Estimate; strong?: boolean }[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 pt-3 pb-2">
      <ul className="divide-y divide-line">
        {rows.map(({ label, value: e, strong }) => (
          <li
            key={label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[190px_minmax(0,1fr)_150px]"
          >
            <span className={strong ? "font-semibold" : ""}>{label}</span>
            <span className="text-right tabular-nums sm:order-last">
              <strong className={strong ? "" : "font-medium"}>{percent(e.value)}</strong>
              {e.low !== null && (
                <span className="ml-2 text-sm text-muted">
                  {percent(e.low)} a {percent(e.high)}
                </span>
              )}
            </span>
            <span aria-hidden className="relative col-span-2 h-4 sm:col-span-1">
              <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
              {[0, 50, 100].map((t) => (
                <span key={t} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-[#a9b5b0]" style={{ left: `${t}%` }} />
              ))}
              {e.value !== null && e.low !== null && e.high !== null && (
                <span className={strong ? "text-accent" : "text-[#6f7f78]"}>
                  <span
                    className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-current"
                    style={{ left: `${e.low * 100}%`, width: `${(e.high - e.low) * 100}%` }}
                  />
                  <span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-surface"
                    style={{ left: `${e.value * 100}%` }}
                  />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden className="hidden grid-cols-[190px_minmax(0,1fr)_150px] gap-x-4 text-xs text-muted sm:grid">
        <span />
        <span className="flex justify-between">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </span>
      </div>
    </div>
  );
}

export function Table({ caption, head, rows }: { caption?: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div>
      {/* Fora da área que rola, senão a legenda some junto com as colunas no celular. */}
      {caption && <p className="mb-2 text-sm text-muted">{caption}</p>}
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={caption ?? head.filter(Boolean).join(", ")}
      >
        <table aria-label={caption} className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-[#a9b5b0] text-left">
              {head.map((h) => (
                <th key={h} scope="col" className="py-2 pr-4 align-bottom font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {rows.map((cells, i) => (
              <tr key={i}>
                {cells.map((c, n) =>
                  n === 0 ? (
                    <th key={n} scope="row" className="py-2 pr-4 text-left font-medium">
                      {c}
                    </th>
                  ) : (
                    <td key={n} className="py-2 pr-4">
                      {c}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

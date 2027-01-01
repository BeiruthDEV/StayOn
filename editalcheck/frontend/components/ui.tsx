import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Citation, Job } from "@/lib/api";
import { place } from "@/lib/api";

const VARIANTS = {
  primary: "bg-accent text-white hover:bg-[#094a3c] disabled:bg-[#7d9a92]",
  plain: "border border-[#a9b5b0] bg-surface hover:bg-sunken disabled:text-muted",
  quiet: "hover:bg-sunken disabled:text-muted",
};

export function Button({
  variant = "plain",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

const TONES = {
  neutral: "bg-sunken text-muted",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent",
};

export function Tag({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-[13px] font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "bad" | "ok"; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${TONES[tone]}`}>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-[#a9b5b0] px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-[52ch] text-muted">{children}</div>}
    </div>
  );
}

export function Loading({ label = "Carregando" }: { label?: string }) {
  return (
    <p role="status" className="py-10 text-center text-muted">
      {label}…
    </p>
  );
}

export function Progress({ job }: { job: Job }) {
  return (
    <div role="status" aria-live="polite" className="text-sm">
      <div className="mb-1 flex justify-between gap-4">
        <span>{job.message}</span>
        <span className="tabular-nums">{Math.round(job.progress * 100)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className="h-full origin-left bg-accent transition-transform duration-500"
          style={{ transform: `scaleX(${Math.max(0.02, job.progress)})` }}
        />
      </div>
    </div>
  );
}

/** Trecho literal do edital. Tocar abre a página de origem com o trecho marcado. */
export function Quote({
  citation,
  onOpen,
  active = false,
}: {
  citation: Citation;
  onOpen: (c: Citation) => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(citation)}
      className={`group block w-full rounded-md px-3 py-2 text-left transition-colors ${active ? "bg-[#fff7cc]" : "bg-sunken hover:bg-[#fffae0]"}`}
    >
      <span className="block font-quote text-[15px] leading-snug">{citation.quote}</span>
      <span className="mt-1 block text-[13px] text-muted">
        <span className="font-semibold text-accent group-hover:underline">{place(citation)}</span> ·{" "}
        {citation.document_title}
      </span>
    </button>
  );
}

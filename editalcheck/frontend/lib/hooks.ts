"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Job, message, request } from "./api";

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  const latest = useRef<string | null>(null);

  const reload = useCallback(async () => {
    latest.current = path;
    if (!path) return;
    try {
      const data = await request<T>(path);
      if (latest.current === path) setState({ path, data });
    } catch (e) {
      if (latest.current === path) setState({ path, error: message(e) });
    }
  }, [path]);

  useEffect(() => {
    // A busca é assíncrona: o estado só muda depois da resposta.
    void reload();
  }, [reload]);

  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, loading: path !== null && !current, reload };
}

/** Acompanha uma tarefa do servidor até o fim. */
export function useJob(onDone: (result: Record<string, string>) => void) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function start(begin: () => Promise<{ job_id: string }>) {
    setError(null);
    setJob({ status: "queued", message: "Enviando", progress: 0, result: null });
    try {
      const { job_id } = await begin();
      const poll = async () => {
        try {
          const next = await request<Job>(`/jobs/${job_id}`);
          if (next.status === "done") {
            setJob(null);
            onDone(next.result ?? {});
          } else if (next.status === "failed") {
            setJob(null);
            setError(next.message);
          } else {
            setJob(next);
            timer.current = setTimeout(poll, 1000);
          }
        } catch (e) {
          setJob(null);
          setError(message(e));
        }
      };
      await poll();
    } catch (e) {
      setJob(null);
      setError(message(e));
    }
  }
  return { job, error, start, running: job !== null };
}

const KEY = "editalcheck.revisor";
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};

/** Nome de quem revisa. Não há login: o nome é declarado e vai para a trilha de auditoria. */
export function useReviewer(): [string, (name: string) => void] {
  const name = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "",
    () => "",
  );
  return [
    name,
    (value) => {
      localStorage.setItem(KEY, value);
      window.dispatchEvent(new Event("storage"));
    },
  ];
}

const WIDE = "(min-width: 1024px)";

export function useWide() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

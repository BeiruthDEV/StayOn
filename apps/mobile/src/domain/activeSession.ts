import { todayIso } from './clock';
import type { FocusSessionRecord } from './session';

/** Em que ponto a sessão está. */
export type SessionStatus = 'idle' | 'running' | 'paused';

/** O que uma sessão carrega, independente de estar correndo ou pausada. */
type Active = {
  id: string;
  /** No que a pessoa escolheu focar. */
  label: string;
  /** Duração total, já considerando as extensões. */
  total: number;
  /** Quantas vezes a sessão foi pausada — as interrupções da sessão. */
  pauses: number;
  /** Bloco da agenda vinculado, marcado como concluído no fim. */
  blockId?: string;
};

/**
 * A sessão em andamento guarda o horário em que termina, e não quantos
 * segundos faltam. A diferença importa porque o cenário normal deste
 * aplicativo é a pessoa sair dele no meio da sessão para tentar abrir outro
 * app: com a tela em segundo plano o sistema estrangula o JavaScript, e uma
 * contagem feita de segundo em segundo atrasaria. Lendo o relógio, o tempo
 * restante está sempre correto, inclusive no instante em que a pessoa volta.
 *
 * Pausada, a sessão guarda o que sobrou; ao retomar, um novo horário de
 * término é calculado a partir dali.
 */
export type SessionState =
  | { status: 'idle' }
  | ({ status: 'running'; endsAt: number } & Active)
  | ({ status: 'paused'; remaining: number } & Active);

export const IDLE: SessionState = { status: 'idle' };

/** Segundos restantes do estado, medidos contra o relógio quando em andamento. */
export function remainingOf(state: SessionState, now: number): number {
  if (state.status === 'idle') return 0;
  if (state.status === 'paused') return state.remaining;
  return Math.min(state.total, Math.max(0, Math.ceil((state.endsAt - now) / 1000)));
}

// Atribui a sessão inteira ao dia do encerramento efetivo, mesmo ao reabrir dias depois.
export function sessionResult(state: SessionState, now: number): FocusSessionRecord | undefined {
  if (state.status === 'idle') return undefined;
  const remaining = remainingOf(state, now);
  const seconds = state.total - remaining;
  if (seconds <= 0) return undefined;
  const completed = state.status === 'running' && now >= state.endsAt;
  return {
    id: state.id,
    date: todayIso(new Date(completed ? state.endsAt : now)),
    label: state.label,
    seconds,
    outcome: completed ? 'completed' : 'abandoned',
  };
}

export function appendOnce(history: readonly FocusSessionRecord[], session: FocusSessionRecord) {
  if (session.seconds <= 0 || history.some((item) => item.id === session.id)) return history;
  return [...history, session];
}

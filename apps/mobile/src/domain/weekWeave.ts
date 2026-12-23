import type { RoutineItem } from './routine';
import { toMinutes } from './timeBlock';

/** Situação de um bloco da rotina numa data. */
export type PieceState = 'done' | 'now' | 'missed' | 'pending';

/** Faixa do dia desenhada, em minutos desde a meia-noite. */
export type HourRange = { from: number; to: number };

/** Menor faixa desenhada: evita que dois blocos vizinhos ocupem a tela toda. */
const MIN_SPAN = 8 * 60;

/** Faixa que cobre todos os blocos da semana, em horas cheias. */
export function hourRange(items: readonly RoutineItem[]): HourRange {
  if (items.length === 0) return { from: 6 * 60, to: 22 * 60 };
  const from = Math.floor(Math.min(...items.map((item) => toMinutes(item.start))) / 60) * 60;
  const to = Math.ceil(Math.max(...items.map((item) => toMinutes(item.end))) / 60) * 60;
  const missing = Math.max(0, MIN_SPAN - (to - from));
  const start = Math.max(0, Math.min(from - missing / 2, 1440 - MIN_SPAN));
  return { from: missing ? start : from, to: missing ? start + MIN_SPAN : to };
}

/** Posição e altura do bloco dentro da coluna, em px. */
export function pieceBox(item: Pick<RoutineItem, 'start' | 'end'>, range: HourRange, height: number) {
  const scale = height / (range.to - range.from);
  const size = Math.max(MIN_PIECE, (toMinutes(item.end) - toMinutes(item.start)) * scale - GAP);
  const top = (toMinutes(item.start) - range.from) * scale;
  return { top: Math.min(top, height - size), height: size };
}

/** Altura mínima para um bloco curto continuar visível. */
const MIN_PIECE = 9;

/** Respiro entre blocos seguidos. */
const GAP = 2;

export function pieceState(
  item: Pick<RoutineItem, 'start' | 'end'>,
  done: boolean,
  date: string,
  today: string,
  time: string,
): PieceState {
  if (done) return 'done';
  if (date !== today) return date < today ? 'missed' : 'pending';
  if (toMinutes(item.end) <= toMinutes(time)) return 'missed';
  return toMinutes(item.start) <= toMinutes(time) ? 'now' : 'pending';
}

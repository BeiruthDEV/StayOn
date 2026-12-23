import type { RoutineItem } from './routine';
import type { Task } from './task';
import { toMinutes, type TimeBlock } from './timeBlock';
import { clampTime } from './timeRange';
import { pieceState, type PieceState } from './weekWeave';

/** Um compromisso do dia, da agenda ou da rotina. */
export type PlanEntry = {
  key: string;
  title: string;
  start: string;
  end: string;
  state: PieceState;
} & ({ kind: 'block'; source: TimeBlock } | { kind: 'routine'; source: RoutineItem });

/** Tempo livre entre dois compromissos. */
export type Gap = { start: string; end: string; minutes: number };

export type DaySegment =
  | { kind: 'entry'; key: string; entry: PlanEntry }
  | { kind: 'gap'; key: string; gap: Gap };

export type DayPlan = {
  /** O que já foi feito ou ficou para trás. */
  before: PlanEntry[];
  /** De agora até o fim do dia: compromissos e vazios, em ordem. */
  segments: DaySegment[];
  /** Minutos livres até `until`. */
  free: number;
  until: string;
};

/** Até quando o dia conta, se nada marcado passar disso. */
const DAY_END = 22 * 60;

/** Vazio menor que isto é só respiro entre dois compromissos. */
const MIN_GAP = 15;

type DayPlanInput = {
  /** Blocos da agenda de hoje. */
  blocks: readonly TimeBlock[];
  /** Blocos da rotina que caem hoje. */
  routine: readonly RoutineItem[];
  isRoutineDone: (id: string) => boolean;
  /** Hora atual, HH:MM. */
  time: string;
  today: string;
};

export function buildDayPlan({ blocks, routine, isRoutineDone, time, today }: DayPlanInput): DayPlan {
  const fromBlocks = blocks.map((block): PlanEntry => ({
    kind: 'block',
    key: `block:${block.id}`,
    title: block.title,
    start: block.start,
    end: block.end,
    state: pieceState(block, block.status === 'done', today, today, time),
    source: block,
  }));
  const fromRoutine = routine
    // O mesmo compromisso nos dois lugares aparece uma vez só.
    .filter((item) => !blocks.some((block) => sameTitle(block.title, item.title) && overlaps(block, item)))
    .map((item): PlanEntry => ({
      kind: 'routine',
      key: `routine:${item.id}`,
      title: item.title,
      start: item.start,
      end: item.end,
      state: pieceState(item, isRoutineDone(item.id), today, today, time),
      source: item,
    }));

  const entries = [...fromBlocks, ...fromRoutine].sort(
    (a, b) => toMinutes(a.start) - toMinutes(b.start),
  );
  const ahead = entries.filter((entry) => entry.state === 'now' || entry.state === 'pending');
  const until = Math.max(DAY_END, ...ahead.map((entry) => toMinutes(entry.end)));

  const segments: DaySegment[] = [];
  let free = 0;
  let cursor = Math.ceil(toMinutes(time) / 5) * 5;
  const addGap = (to: number) => {
    const minutes = to - cursor;
    if (minutes < MIN_GAP) return;
    free += minutes;
    const start = clampTime(cursor);
    segments.push({ kind: 'gap', key: `gap:${start}`, gap: { start, end: clampTime(to), minutes } });
  };

  for (const entry of ahead) {
    addGap(toMinutes(entry.start));
    segments.push({ kind: 'entry', key: entry.key, entry });
    cursor = Math.max(cursor, toMinutes(entry.end));
  }
  addGap(until);

  return {
    before: entries.filter((entry) => entry.state === 'done' || entry.state === 'missed'),
    segments,
    free,
    until: clampTime(until),
  };
}

/** Algo que a pessoa quer fazer hoje e ainda não tem hora. */
export type Waiting = {
  key: string;
  title: string;
  tag: string;
  minutes: number;
  /** Presente quando é um bloco cujo horário passou. */
  block?: TimeBlock;
  /** Presente quando é uma prioridade. */
  taskId?: string;
};

/** Fila de encaixe: o que ficou para trás e as prioridades ainda sem horário. */
export function waitingFor(plan: DayPlan, tasks: readonly Task[]): Waiting[] {
  const late = plan.before.flatMap((entry): Waiting[] =>
    entry.kind === 'block' && entry.state === 'missed'
      ? [
          {
            key: entry.key,
            title: entry.title,
            tag: entry.source.tag,
            minutes: toMinutes(entry.end) - toMinutes(entry.start),
            block: entry.source,
          },
        ]
      : [],
  );
  // O que já está no dia, ou na fila como bloco, não entra de novo como prioridade.
  const placed = [
    ...plan.segments.flatMap((segment) => (segment.kind === 'entry' ? [segment.entry] : [])),
    ...plan.before.filter((entry) => entry.kind === 'block' && entry.state === 'missed'),
  ];
  const isPlaced = (task: Task) =>
    placed.some(
      (entry) =>
        sameTitle(entry.title, task.title) ||
        (entry.kind === 'block' && entry.source.taskId === task.id),
    );
  const open = tasks
    .filter((task) => !task.done && !isPlaced(task))
    .map((task): Waiting => ({
      key: `task:${task.id}`,
      title: task.title,
      tag: task.tag,
      minutes: 60,
      taskId: task.id,
    }));
  return [...late, ...open];
}

/** Compromissos ainda por vir que ocupam o mesmo horário. */
export function clashes(plan: DayPlan, start: string, end: string, ignoreKey?: string): PlanEntry[] {
  return plan.segments.flatMap((segment) =>
    segment.kind === 'entry' && segment.key !== ignoreKey && overlaps(segment.entry, { start, end })
      ? [segment.entry]
      : [],
  );
}

type Range = { start: string; end: string };

const overlaps = (a: Range, b: Range) =>
  toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);

/** O mesmo assunto escrito em dois lugares. */
export const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

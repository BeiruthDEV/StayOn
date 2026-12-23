import type { Habit } from './habit';
import type { Task } from './task';
import { effectiveStatus, sortByStart, toMinutes, type TimeBlock } from './timeBlock';

/** Uma coisa do dia, venha ela das prioridades, dos hábitos ou da agenda. */
export type DayItem = { key: string; title: string; detail: string; time?: string } & (
  | { kind: 'task'; source: Task }
  | { kind: 'habit'; source: Habit }
  | { kind: 'block'; source: TimeBlock }
);

export type DayFlow = {
  /** O que já foi feito; o mais recente fica por último. */
  done: DayItem[];
  /** O que fazer agora. */
  now: DayItem | undefined;
  /** O que vem depois, em ordem. */
  next: DayItem[];
};

type DayFlowInput = {
  tasks: readonly Task[];
  habits: readonly Habit[];
  /** Blocos de hoje. */
  blocks: readonly TimeBlock[];
  /** Hora atual, HH:MM. */
  time: string;
  /** Item que a pessoa escolheu fazer antes dos outros. */
  picked?: string | undefined;
  /** Chaves na ordem em que foram concluídas. */
  finished?: readonly string[];
};

const join = (...parts: string[]) => parts.filter((part) => part !== '').join(' · ');

const fromTask = (task: Task): DayItem => ({
  kind: 'task',
  key: `task:${task.id}`,
  title: task.title,
  detail: join('Prioridade', task.tag),
  source: task,
});

const fromHabit = (habit: Habit): DayItem => ({
  kind: 'habit',
  key: `habit:${habit.id}`,
  title: habit.name,
  detail: join('Hábito', habit.goal),
  source: habit,
});

const fromBlock = (block: TimeBlock): DayItem => ({
  kind: 'block',
  key: `block:${block.id}`,
  title: block.title,
  detail: join(`${block.start} – ${block.end}`, block.tag),
  time: block.start,
  source: block,
});

/**
 * Põe o dia em uma fila só. O bloco cujo horário chegou passa na frente;
 * depois vêm as prioridades, os blocos de mais tarde e os hábitos.
 * Bloco perdido fica fora: quem cuida dele é o Planejar.
 */
export function buildDayFlow({
  tasks,
  habits,
  blocks,
  time,
  picked,
  finished = [],
}: DayFlowInput): DayFlow {
  const active = habits.filter((habit) => !habit.paused);
  const pending = sortByStart(blocks).filter((block) => effectiveStatus(block, time) === 'upcoming');
  const started = (block: TimeBlock) => toMinutes(block.start) <= toMinutes(time);

  const open = [
    ...pending.filter(started).map(fromBlock),
    ...tasks.filter((task) => !task.done).map(fromTask),
    ...pending.filter((block) => !started(block)).map(fromBlock),
    ...active.filter((habit) => !habit.done).map(fromHabit),
  ];

  const done = [
    ...active.filter((habit) => habit.done).map(fromHabit),
    ...sortByStart(blocks).filter((block) => block.status === 'done').map(fromBlock),
    ...tasks.filter((task) => task.done).map(fromTask),
  ].sort((a, b) => finished.indexOf(a.key) - finished.indexOf(b.key));

  const now = open.find((item) => item.key === picked) ?? open[0];
  return { done, now, next: open.filter((item) => item !== now) };
}

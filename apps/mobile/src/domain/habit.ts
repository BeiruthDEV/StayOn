import { shiftDate, todayIso } from './clock';
import { createId } from './id';

/** Hábito acompanhado diariamente. */
export type Habit = {
  id: string;
  name: string;
  /** Meta declarada do hábito, ex.: "20 min/dia". */
  goal: string;
  /** Dias consecutivos cumpridos. */
  streak: number;
  completedDates?: readonly string[];
  done: boolean;
  /** Progresso do dia em texto, ex.: "34/60 min". */
  progressLabel: string;
  paused: boolean;
};

/** Hábitos pausados não podem ser concluídos — regra do protótipo. */
export function canToggleHabit(habit: Habit): boolean {
  return !habit.paused;
}

export function habitOn(habit: Habit, date: string): Habit {
  const dates = new Set(habit.completedDates ?? []);
  const done = dates.has(date);
  let cursor = done ? date : shiftDate(date, -1);
  let streak = 0;
  while (dates.delete(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return { ...habit, done, streak };
}

export function setHabitDone(habits: readonly Habit[], id: string, done: boolean, date = todayIso()): Habit[] {
  return habits.map((habit) => {
    if (habit.id !== id || !canToggleHabit(habit)) return habit;
    const dates = new Set(habit.completedDates);
    if (done) dates.add(date);
    else dates.delete(date);
    return habitOn({ ...habit, completedDates: [...dates] }, date);
  });
}

export function toggleHabitDone(habits: readonly Habit[], id: string, date = todayIso()): Habit[] {
  const habit = habits.find((item) => item.id === id);
  return setHabitDone(habits, id, !habit?.completedDates?.includes(date), date);
}

/** Hábitos ativos exibidos na Home — o protótipo mostra os dois primeiros. */
export function habitsForToday(habits: readonly Habit[], limit = 2): Habit[] {
  return habits.filter((habit) => !habit.paused).slice(0, limit);
}

/** Cria um hábito a partir do que foi digitado. */
export function createHabit(name: string, goal: string): Habit {
  return {
    id: createId('habit'),
    name: name.trim(),
    goal: goal.trim(),
    streak: 0,
    completedDates: [],
    done: false,
    progressLabel: goal.trim(),
    paused: false,
  };
}

/** Acrescenta um hábito ao fim da lista. */
export function addHabit(habits: readonly Habit[], habit: Habit): Habit[] {
  return [...habits, habit];
}

/** Remove um hábito. */
export function removeHabit(habits: readonly Habit[], id: string): Habit[] {
  return habits.filter((habit) => habit.id !== id);
}

/** Alterna entre pausado e ativo. Preserva o histórico. */
export function togglePaused(habits: readonly Habit[], id: string): Habit[] {
  return habits.map((habit) =>
    habit.id === id
      ? { ...habit, paused: !habit.paused }
      : habit,
  );
}

/** Quantos hábitos ativos já foram cumpridos hoje. */
export function completedToday(habits: readonly Habit[]): number {
  return habits.filter((habit) => !habit.paused && habit.done).length;
}

/** Altera o nome e a meta de um hábito existente. */
export function editHabit(
  habits: readonly Habit[],
  id: string,
  name: string,
  goal: string,
): Habit[] {
  return habits.map((habit) =>
    habit.id === id
      ? { ...habit, name: name.trim(), goal: goal.trim(), progressLabel: goal.trim() }
      : habit,
  );
}

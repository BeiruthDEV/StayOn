import { shiftDate } from './clock';
import { focusByDay, sessionsOn, totalFocusSeconds, type FocusSessionRecord } from './session';
import { minutesLabel } from './timeRange';

const ON_DAY = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'] as const;

/** "1h45", "45 min"; um foco de segundos não vira "0 min". */
export function focusLabel(seconds: number): string {
  if (seconds > 0 && seconds < 60) return 'menos de 1 min';
  return minutesLabel(Math.floor(seconds / 60));
}

/** Completa a frase do número grande: "de foco hoje", "na segunda". */
export function dayName(date: string, today: string): string {
  if (date === today) return 'de foco hoje';
  return ON_DAY[new Date(`${date}T12:00:00`).getDay()] ?? '';
}

/** Uma frase sobre o dia escolhido. */
export function daySentence(
  sessions: readonly FocusSessionRecord[],
  week: readonly string[],
  date: string,
  today: string,
): string {
  const day = sessionsOn(sessions, date);
  const seconds = totalFocusSeconds(day);
  const count = `${day.length} ${day.length === 1 ? 'sessão' : 'sessões'}`;

  if (date === today) {
    if (day.length === 0) return 'Uma sessão curta já mantém o ritmo.';
    const yesterday = totalFocusSeconds(sessionsOn(sessions, shiftDate(today, -1)));
    if (yesterday === 0) return count;
    const delta = Math.floor(seconds / 60) - Math.floor(yesterday / 60);
    if (delta === 0) return 'O mesmo que ontem';
    return `${minutesLabel(Math.abs(delta))} a ${delta > 0 ? 'mais' : 'menos'} que ontem`;
  }

  if (day.length === 0) return 'Nenhuma sessão nesse dia';
  const best = Math.max(...focusByDay(sessions, week).map((entry) => entry.seconds));
  return seconds === best ? 'Seu melhor dia da semana' : count;
}

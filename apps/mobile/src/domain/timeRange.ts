import { toMinutes } from './timeBlock';

const LAST_MINUTE = 23 * 60 + 59;

/** Minutos desde a meia-noite em HH:MM, sem sair do dia. */
export function clampTime(minutes: number): string {
  const total = Math.max(0, Math.min(LAST_MINUTE, minutes));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** 90 → "1h30", 45 → "45 min". */
export function minutesLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
}

/** Tempo livre por extenso: "1h10 livre", "3h livres". */
export function freeLabel(minutes: number): string {
  return `${minutesLabel(minutes)} ${minutes >= 60 && minutes < 120 ? 'livre' : 'livres'}`;
}

/** Hora falada: "22:00" → "22h", "22:30" → "22h30". */
export function hourLabel(time: string): string {
  return minutesLabel(toMinutes(time));
}

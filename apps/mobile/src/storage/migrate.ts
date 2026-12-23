import { storageKeys as k, type StorageKey } from './keys';
import { createId } from '../domain/id';

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function validateStored(key: StorageKey, value: unknown) {
  const valid = () => {
    switch (key) {
      case k.preferences:
        return object(value) && typeof value.name === 'string' && strings(value.focusAreas)
          && typeof value.onboarded === 'boolean' && typeof value.sessionMinutes === 'number';
      case k.blockedApps: return strings(value);
      case k.blockingConsent: return typeof value === 'boolean';
      case k.reflections: return object(value) && Object.values(value).every((row) =>
        object(row) && typeof row.worked === 'string' && typeof row.toChange === 'string');
      case k.routine: {
        const list = (rows: unknown) => Array.isArray(rows) && rows.every((row) => object(row)
          && typeof row.id === 'string' && typeof row.title === 'string' && typeof row.tag === 'string'
          && typeof row.start === 'string' && typeof row.end === 'string'
          && typeof row.weekday === 'number' && Number.isInteger(row.weekday) && row.weekday >= 0 && row.weekday <= 6);
        return list(value) || (object(value) && Object.entries(value).every(([date, rows]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) && list(rows)));
      }
      case k.routineLog: return object(value) && Object.values(value).every(strings);
      case k.focusSession:
        return object(value) && (value.status === 'idle' || (typeof value.label === 'string'
          && typeof value.total === 'number' && value.total > 0 && typeof value.pauses === 'number' &&
          ((value.status === 'running' && typeof value.endsAt === 'number') ||
           (value.status === 'paused' && typeof value.remaining === 'number'))));
      default:
        return Array.isArray(value) && value.every((item) => {
          if (!object(item) || typeof item.id !== 'string') return false;
          if (key === k.habits) return typeof item.name === 'string' &&
            (item.completedDates === undefined || strings(item.completedDates));
          if (key === k.sessions) return typeof item.label === 'string' && typeof item.date === 'string'
            && (typeof item.seconds === 'number' || typeof item.minutes === 'number');
          if (typeof item.title !== 'string') return false;
          if (key === k.events) return typeof item.date === 'string';
          if (key === k.tasks) return typeof item.done === 'boolean';
          return typeof item.start === 'string' && typeof item.end === 'string' && typeof item.tag === 'string';
        });
    }
  };
  if (!valid()) throw new Error('Formato local incompatível');
}

// Valores antigos sem data permanecem identificáveis. Não inventar sequências passadas.
export function migrate(key: StorageKey, value: unknown, today: string): unknown {
  if (key === k.focusSession && object(value) && value.status !== 'idle' && !value.id) {
    return { ...value, id: createId('session') };
  }
  if (!Array.isArray(value)) return value;
  // Na versão antiga havia apenas um plano para todas as datas.
  if (key === k.routine) return { '0001-01-01': value };
  let changed = false;
  const result = value.map((item) => {
    if (key === k.blocks && !item.date) {
      changed = true;
      return { ...item, date: today };
    }
    if (key === k.habits && !item.completedDates) {
      changed = true;
      return { ...item, completedDates: [], legacyDone: item.done, done: false };
    }
    // As primeiras versões guardavam a duração em minutos.
    if (key === k.sessions && item.seconds === undefined) {
      const { minutes, ...session } = item;
      changed = true;
      return { ...session, seconds: minutes * 60 };
    }
    return item;
  });
  return changed ? result : value;
}

/**
 * Chaves do armazenamento local.
 * O prefixo evita colisão com outros dados no mesmo dispositivo.
 */
export const storageKeys = {
  blockingConsent: 'stayon:blockingConsent',
  tasks: 'stayon:tasks',
  habits: 'stayon:habits',
  blocks: 'stayon:blocks',
  events: 'stayon:events',
  sessions: 'stayon:sessions',
  preferences: 'stayon:preferences',
  reflections: 'stayon:reflections',
  blockedApps: 'stayon:blockedApps',
  focusSession: 'stayon:focusSession',
  routine: 'stayon:routine',
  routineLog: 'stayon:routineLog',
} as const;

export type StorageKey = (typeof storageKeys)[keyof typeof storageKeys];

/** Todas as chaves, usado ao apagar os dados do aplicativo. */
export const allStorageKeys: readonly StorageKey[] = Object.values(storageKeys);

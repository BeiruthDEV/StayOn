import { createContext, useCallback, useContext, useMemo } from 'react';

import { appendOnce } from '@/domain/activeSession';
import type { FocusSessionRecord } from '@/domain/session';
import { storageKeys, usePersistentState } from '@/storage';

type SessionsContextValue = {
  /** Histórico de sessões de foco, da mais antiga para a mais recente. */
  sessions: readonly FocusSessionRecord[];
  /** Registra uma sessão encerrada e devolve o registro criado. */
  record: (session: FocusSessionRecord) => void;
};

const SessionsContext = createContext<SessionsContextValue | null>(null);

/** O histórico começa vazio: só entra o que a pessoa realmente fez. */
const NO_SESSIONS: readonly FocusSessionRecord[] = [];

export function SessionsProvider({ children }: { children: React.ReactNode }) {
  const { value: sessions, setValue } = usePersistentState<readonly FocusSessionRecord[]>(
    storageKeys.sessions,
    NO_SESSIONS,
  );

  const record = useCallback(
    (session: FocusSessionRecord) => setValue((current) => appendOnce(current, session)),
    [setValue],
  );

  const value = useMemo(
    () => ({ sessions, record }),
    [sessions, record],
  );

  return <SessionsContext.Provider value={value}>{children}</SessionsContext.Provider>;
}

export function useSessions(): SessionsContextValue {
  const context = useContext(SessionsContext);
  if (context === null) {
    throw new Error('useSessions precisa estar dentro de SessionsProvider.');
  }
  return context;
}

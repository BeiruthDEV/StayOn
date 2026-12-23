import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { EXTENSION_MINUTES } from '@/domain/focusSession';
import { storageKeys, usePersistentState } from '@/storage';

import { IDLE, remainingOf, sessionResult, type SessionState, type SessionStatus } from '@/domain/activeSession';
import { createId } from '@/domain/id';
import { durationLabel } from '@/domain/usage';
import { useBlockedApps, useBlocks, useSessions, useToast } from '@/state';

type FocusSession = {
  status: SessionStatus;
  /** Falso até a sessão salva ser lida do disco. */
  hydrated: boolean;
  label: string;
  /** Segundos restantes da sessão. */
  remaining: number;
  total: number;
  /** Segundos já focados. */
  elapsed: number;
  pauses: number;
  /** Horário em que a sessão termina, ou zero se não há sessão correndo. */
  endsAt: number;
  blockId: string | undefined;
  /** Começa uma sessão com a duração, o rótulo e o bloco escolhidos. */
  start: (minutes: number, label: string, blockId?: string) => void;
  /** Alterna entre pausado e em andamento. */
  togglePause: () => void;
  /** Acrescenta EXTENSION_MINUTES ao tempo restante e ao total. */
  extend: () => void;
  /** Encerra e volta ao estado de montar uma nova sessão. */
  stop: () => void;
};

const FocusContext = createContext<FocusSession | null>(null);

export function useFocusSession() {
  const focus = useContext(FocusContext);
  if (!focus) throw new Error('Sessão fora de FocusProvider');
  return focus;
}

// O controle da sessão permanece ativo em todas as abas.
export function FocusProvider({ children }: { children: React.ReactNode }) {
  const value = useTimer();
  return createElement(FocusContext.Provider, { value }, children);
}

function useTimer(): FocusSession {
  const { sessions, record } = useSessions();
  const { setStatus } = useBlocks();
  const { showToast } = useToast();
  const { startBlocking, stopBlocking } = useBlockedApps();
  const closing = useRef<string | undefined>(undefined);
  const { value: state, setValue: setState, hydrated } = usePersistentState<SessionState>(
    storageKeys.focusSession,
    IDLE,
  );
  const [now, setNow] = useState(() => Date.now());

  const running = state.status === 'running';
  const remaining = remainingOf(state, now);
  const finished = running && remaining === 0;
  const endsAt = running ? state.endsAt : 0;
  const recorded = state.status === 'idle' ? undefined : sessions.find((entry) => entry.id === state.id);

  const stop = useCallback(() => {
    if (state.status === 'idle' || closing.current === state.id) return;
    closing.current = state.id;
    const result = recorded ?? sessionResult(state, Date.now());
    if (result) {
      record(result);
      if (result.outcome === 'completed' && state.blockId) setStatus(state.blockId, 'done');
      const label = result.outcome === 'completed' ? 'Foco concluído' : 'Sessão interrompida';
      showToast(label + ' · ' + durationLabel(result.seconds));
    } else {
      showToast('Sessão cancelada');
    }
    setState(IDLE);
  }, [state, recorded, record, setStatus, showToast, setState]);

  useEffect(() => {
    if (finished || recorded) stop();
  }, [finished, recorded, stop]);

  useEffect(() => {
    if (endsAt > Date.now() && !recorded) startBlocking(endsAt);
    else stopBlocking();
  }, [startBlocking, stopBlocking, endsAt, recorded, finished]);


  // Reler o relógio é o que redesenha a tela. Além do intervalo, o retorno do
  // aplicativo ao primeiro plano força uma leitura, para o número aparecer
  // certo de imediato em vez de só no próximo segundo.
  useEffect(() => {
    if (!running || finished) return;

    const interval = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') setNow(Date.now());
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [running, finished]);

  const start = useCallback(
    (minutes: number, label: string, blockId?: string) => {
      const seconds = Math.max(1, Math.round(minutes)) * 60;
      const agora = Date.now();

      setNow(agora);
      setState({
        status: 'running',
        id: createId('session'),
        label,
        total: seconds,
        endsAt: agora + seconds * 1000,
        pauses: 0,
        ...(blockId === undefined ? {} : { blockId }),
      });
    },
    [setState],
  );

  const togglePause = useCallback(() => {
    // O horário é lido aqui fora: o atualizador de estado precisa ser função
    // pura, porque o React pode executá-lo mais de uma vez.
    const agora = Date.now();

    setNow(agora);
    setState((current) => {
      if (current.status === 'running' && current.endsAt > agora) {
        const { status, endsAt, ...resto } = current;
        return { ...resto, status: 'paused', remaining: remainingOf(current, agora), pauses: resto.pauses + 1 };
      }

      if (current.status === 'paused') {
        const { status, remaining: sobrou, ...resto } = current;
        return { ...resto, status: 'running', endsAt: agora + sobrou * 1000 };
      }

      return current;
    });
  }, [setState]);

  const extend = useCallback(() => {
    const extra = EXTENSION_MINUTES * 60;
    const agora = Date.now();

    setNow(agora);
    setState((current) => {
      if (current.status === 'running' && current.endsAt > agora) {
        return { ...current, total: current.total + extra, endsAt: current.endsAt + extra * 1000 };
      }

      if (current.status === 'paused') {
        return { ...current, total: current.total + extra, remaining: current.remaining + extra };
      }

      return current;
    });
  }, [setState]);


  const total = state.status === 'idle' ? 0 : state.total;

  return {
    status: state.status,
    hydrated,
    label: state.status === 'idle' ? '' : state.label,
    remaining,
    total,
    elapsed: total - remaining,
    pauses: state.status === 'idle' ? 0 : state.pauses,
    endsAt: state.status === 'running' ? state.endsAt : 0,
    blockId: state.status === 'idle' ? undefined : state.blockId,
    start,
    togglePause,
    extend,
    stop,
  };
}

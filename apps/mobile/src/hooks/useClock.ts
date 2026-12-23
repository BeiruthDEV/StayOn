import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { currentTime, todayIso } from '@/domain/clock';

function snapshot() {
  const date = new Date();
  return { today: todayIso(date), time: currentTime(date) };
}

/** Atualiza também quando o sistema suspende os timers em segundo plano. */
export function useClock() {
  const [clock, setClock] = useState(snapshot);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      setClock(snapshot());
      timer = setTimeout(refresh, 60000 - (Date.now() % 60000));
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return clock;
}

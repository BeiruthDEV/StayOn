import { useState } from 'react';

import { toMinutes } from '@/domain/timeBlock';
import { clampTime } from '@/domain/timeRange';

/** Início e fim de um formulário. O fim acompanha quando o início muda. */
export function useTimeRange() {
  const [start, setStart] = useState('08:00');
  // Guardar a duração, e não o fim, preserva o tamanho do bloco.
  const [duration, setDuration] = useState(60);

  const end = clampTime(toMinutes(start) + duration);
  const minutes = toMinutes(end) - toMinutes(start);
  const backwards = minutes <= 0;

  return {
    start,
    end,
    minutes,
    /** O fim está antes do início. */
    backwards,
    reset: (nextStart: string, nextDuration: number) => {
      setStart(nextStart);
      setDuration(nextDuration);
    },
    changeStart: (next: string) => {
      // Com o fim antes do início, mexer no início precisa poder corrigir.
      if (backwards) setDuration(toMinutes(end) - toMinutes(next));
      setStart(next);
    },
    changeEnd: (next: string) => setDuration(toMinutes(next) - toMinutes(start)),
  };
}

import { useCallback, useState } from 'react';
import type { StorageKey } from './keys';
import { useStorage } from './StorageProvider';

/** O provedor carrega e valida o disco antes de montar qualquer formulário. */
export function usePersistentState<T>(key: StorageKey, initial: T) {
  const { store } = useStorage();
  const [fallback] = useState(() => initial);
  const [value, setState] = useState(() => (store.memory.get(key) as T | undefined) ?? initial);

  const setValue = useCallback((update: T | ((current: T) => T)) => {
    const current = (store.memory.get(key) as T | undefined) ?? fallback;
    const next = typeof update === 'function' ? (update as (v: T) => T)(current) : update;
    if (next === current) return;
    store.save(key, next);
    setState(next);
  }, [store, key, fallback]);

  return { value, setValue, hydrated: true };
}

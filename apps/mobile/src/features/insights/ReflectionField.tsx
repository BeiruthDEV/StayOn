import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { TextField } from '@/components';

type ReflectionFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onSave: (text: string) => void;
};

/** Espera entre a última tecla e a gravação. */
const SAVE_DELAY = 500;

/**
 * Campo de texto livre das perguntas de reflexão da semana.
 *
 * Gravar significa cifrar todas as reflexões, então a escrita espera uma pausa
 * na digitação. Sair do campo, da tela ou do aplicativo grava na hora, para
 * nada se perder.
 */
export function ReflectionField({ label, placeholder, value, onSave }: ReflectionFieldProps) {
  const [text, setText] = useState(value);
  const pending = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useRef(onSave);

  useEffect(() => {
    save.current = onSave;
  }, [onSave]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (pending.current === undefined) return;
    const next = pending.current;
    pending.current = undefined;
    save.current(next);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, [flush]);

  return (
    <TextField
      label={label}
      placeholder={placeholder}
      value={text}
      multiline
      onChangeText={(next) => {
        setText(next);
        pending.current = next;
        clearTimeout(timer.current);
        timer.current = setTimeout(flush, SAVE_DELAY);
      }}
      onBlur={flush}
    />
  );
}

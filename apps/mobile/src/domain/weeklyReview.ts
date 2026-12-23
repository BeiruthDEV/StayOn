/** Texto livre que a pessoa escreve sobre a semana. */
export type Reflection = {
  worked: string;
  toChange: string;
};

export const emptyReflection: Reflection = { worked: '', toChange: '' };

/** Meta semanal padrão de foco, em segundos (10 horas). */
export const WEEKLY_FOCUS_TARGET = 10 * 60 * 60;

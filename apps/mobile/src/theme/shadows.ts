import type { ViewStyle } from 'react-native';

/** Só o que flutua sobre o conteúdo tem sombra. Cartões se separam pela luz. */
export const shadows = {
  /** FAB: 0 8px 24px rgba(0,0,0,.6) */
  floating: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 10,
  },
  /** Toast: 0 12px 32px rgba(0,0,0,.6) */
  toast: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 32,
    elevation: 14,
  },
} as const satisfies Record<string, ViewStyle>;

/**
 * Paleta do StayOn, em tema escuro único, na proporção 60/30/10:
 *
 * - 60% preto: fundo e superfícies.
 * - 30% branco: texto, ícones e o que já está marcado ou selecionado.
 * - 10% âmbar (`accent`): só onde a pessoa deve olhar ou tocar — a ação
 *   principal da tela, a aba atual, o "agora" e o progresso do dia.
 *
 * O âmbar perde a força se virar enfeite. Itens já selecionados ficam brancos,
 * ações secundárias ficam neutras e ações destrutivas usam `danger`.
 */
export const colors = {
  /** Fundo da aplicação. */
  background: '#050505',
  /** Superfície de cartão elevado sobre o fundo. */
  surface: '#0A0A0B',
  /** Superfície de item selecionado / toast / chip ativo. */
  surfaceRaised: '#121214',
  /** Borda padrão de superfícies. */
  border: '#1B1B1E',
  /** Borda de ênfase (item selecionado, checkbox inativo). */
  borderStrong: '#60606A',
  /** Separador de linhas de lista. */
  hairline: '#121214',
  /** Texto primário. */
  text: '#F5F5F5',
  /** Texto secundário. */
  textMuted: '#A3A3AA',
  /** Texto terciário / ícone inativo. */
  textDim: '#929299',
  /** Texto de menor ênfase (placeholder). */
  textFaint: '#85858F',
  /** Texto/ícone sobre superfícies claras ou âmbar (botão primário). */
  onLight: '#080808',
  /** Preenchimento sólido claro (checkbox marcado, barra de progresso). */
  fillLight: '#F5F5F5',
  /** Cor de impacto: onde queremos o olhar e o toque. */
  accent: '#FF9F1A',
  /** Fio de luz no topo das superfícies âmbar. */
  accentHighlight: '#FFC870',
  /** Borda discreta de destaque, ex.: o dia de hoje. */
  accentBorder: '#6B4712',
  /** Texto de alerta — bloco perdido, aumento de distração. */
  danger: '#EFA3A3',
  /** Superfície do cartão de alerta. */
  dangerSurface: '#1C0F11',
  /** Borda do cartão de alerta. */
  dangerBorder: '#3B1E21',
  /** Preenchimento sólido do botão de alerta. */
  dangerFill: '#F6B9B9',
  /** Texto de confirmação — conexão ativa, meta batida. */
  success: '#8FD9A8',
  transparent: 'transparent',
} as const;

/** Gradiente âmbar do botão primário e do FAB. */
export const gradients = {
  cta: ['#FFB23E', '#FF9A14'] as const,
};

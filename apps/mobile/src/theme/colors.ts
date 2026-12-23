/**
 * Paleta do StayOn, em tema escuro único, na proporção 60/30/10:
 *
 * - 60% preto: fundo e superfícies.
 * - 30% branco: texto, ícones e o que já está marcado ou selecionado.
 * - 10% âmbar (`accent`): só onde a pessoa deve olhar ou tocar — a ação
 *   principal da tela, a aba atual, o "agora" e o progresso do dia.
 *
 * As superfícies são véus de branco sobre o fundo, sem contorno: a hierarquia
 * vem da luz, não de linhas. O que cobre conteúdo usa `sheet`, que é opaco.
 *
 * O âmbar perde a força se virar enfeite. Itens já selecionados ficam brancos,
 * ações secundárias ficam neutras e ações destrutivas usam `danger`.
 */
export const colors = {
  /** Fundo da aplicação. */
  background: '#050505',
  /** Superfície de cartão elevado sobre o fundo. */
  surface: 'rgba(255, 255, 255, 0.045)',
  /** Superfície de item selecionado / toast / chip ativo. */
  surfaceRaised: 'rgba(255, 255, 255, 0.08)',
  /** Painéis e avisos que flutuam sobre o conteúdo. */
  sheet: '#121214',
  /** Etiquetas que descansam no pé da tela, por cima do que rola. */
  tray: '#1D1D20',
  /** Véu da navegação de vidro, por cima do desfoque. */
  glass: 'rgba(24, 24, 27, 0.36)',
  /** Véu da lente que marca a aba atual. */
  glassLens: 'rgba(255, 255, 255, 0.07)',
  /** Luz que corre pela borda do vidro. */
  glassRim: '#FFFFFF',
  /** Trilho da chave desligada. */
  toggleOff: 'rgba(255, 255, 255, 0.16)',
  /** Bloco da rotina que ainda vem. */
  piece: 'rgba(255, 255, 255, 0.17)',
  /** Borda padrão de superfícies. */
  border: 'rgba(255, 255, 255, 0.07)',
  /** Borda de ênfase (item selecionado, checkbox inativo). */
  borderStrong: '#5C5C66',
  /** Separador de linhas de lista. */
  hairline: 'rgba(255, 255, 255, 0.06)',
  /** Texto primário. */
  text: '#F5F5F5',
  /** Texto secundário. */
  textMuted: '#A3A3AA',
  /** Texto terciário / ícone inativo. */
  textDim: '#929299',
  /** Texto de menor ênfase (placeholder). */
  textFaint: '#85858F',
  /** Texto/ícone sobre superfícies claras (item marcado). */
  onLight: '#080808',
  /** Preenchimento sólido claro (checkbox marcado, barra de progresso). */
  fillLight: '#F5F5F5',
  /** Cor de impacto: onde queremos o olhar e o toque. */
  accent: '#FF9F1A',
  /** Vidro escuro da ação principal, aceso por dentro pelo âmbar. */
  accentGlass: '#241707',
  /** Âmbar recuado, para o que acompanha o número principal. */
  accentDim: '#9A651C',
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

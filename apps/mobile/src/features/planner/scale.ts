/** Um minuto em px: o dia inteiro na mesma escala. */
const MINUTE = 0.9;

/**
 * Altura de um trecho do dia. O piso mantém um bloco curto fácil de tocar, e o
 * teto evita que uma tarde vazia empurre o resto para fora da tela.
 */
export const segmentHeight = (minutes: number) => Math.round(Math.max(46, Math.min(220, minutes * MINUTE)));

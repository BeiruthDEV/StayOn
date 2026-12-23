const SIZES = [56, 48, 40, 34, 28] as const;

/** Largura média de uma letra da Outfit em relação ao corpo do texto. */
const LETTER = 0.54;

/**
 * Maior corpo em que o título cabe em três linhas sem quebrar palavra no meio.
 * Quando o texto já traz as próprias quebras, cada linha precisa caber inteira.
 * O último é o piso: um título muito longo ganha mais linhas, nunca reticências.
 */
export function heroSize(title: string, width: number, max: number = SIZES[0]): number {
  const broken = title.includes('\n');
  const longest = Math.max(...title.split(broken ? '\n' : /\s+/).map((part) => part.length));
  return (
    SIZES.find(
      (size) =>
        size <= max &&
        longest * LETTER * size <= width &&
        (broken || title.length * LETTER * size <= width * 2.6),
    ) ?? 28
  );
}

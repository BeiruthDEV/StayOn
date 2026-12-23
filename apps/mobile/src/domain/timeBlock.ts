import type { IconName } from '@/icons';

import { currentTime, todayIso } from './clock';
import { createId } from './id';

/** Situação de um bloco na agenda do dia. */
export type BlockStatus = 'done' | 'missed' | 'upcoming';

/** Bloco de tempo planejado na linha do tempo. */
export type TimeBlock = {
  id: string;
  title: string;
  /** Início no formato HH:MM. */
  start: string;
  /** Fim no formato HH:MM. */
  end: string;
  /** Área a que o bloco pertence, exibida como etiqueta. */
  tag: string;
  icon: IconName;
  status: BlockStatus;
  date: string;
};

/** Converte HH:MM em minutos desde a meia-noite. */
export function toMinutes(time: string): number {
  const [hours = '0', minutes = '0'] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

/** Converte minutos desde a meia-noite em HH:MM. */
export function toTime(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const rest = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** Duração do bloco em minutos. */
export function durationOf(block: TimeBlock): number {
  return toMinutes(block.end) - toMinutes(block.start);
}

/** Duração legível: "2h", "30m" ou "1h 30m". */
export function durationLabel(block: TimeBlock): string {
  const total = durationOf(block);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/** Linha de horário do bloco: "08:00 – 10:00 · 2h". */
export function scheduleLabel(block: TimeBlock): string {
  return `${block.start} – ${block.end} · ${durationLabel(block)}`;
}

/** Ordena os blocos pelo horário de início. */
export function sortByStart(blocks: readonly TimeBlock[]): TimeBlock[] {
  return [...blocks].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

/** Primeiro bloco perdido do dia, se houver. */
export function findMissed(blocks: readonly TimeBlock[]): TimeBlock | undefined {
  return sortByStart(blocks).find((block) => block.status === 'missed');
}

/**
 * Move um bloco para um novo horário preservando a duração.
 * O bloco reagendado volta a ser um compromisso futuro.
 */
export function rescheduleBlock(
  blocks: readonly TimeBlock[],
  id: string,
  newStart: string,
): TimeBlock[] {
  return sortByStart(
    blocks.map((block) => {
      if (block.id !== id || !canReschedule(block, newStart)) return block;
      return {
        ...block,
        start: newStart,
        end: toTime(toMinutes(newStart) + durationOf(block)),
        status: 'upcoming',
      };
    }),
  );
}

/** Cria um bloco a partir do que foi preenchido no formulário. */
export function createBlock(
  title: string,
  start: string,
  end: string,
  tag: string,
  icon: IconName,
): TimeBlock {
  return {
    date: todayIso(),
    id: createId('block'),
    title: title.trim(),
    start,
    end,
    tag: tag.trim(),
    icon,
    status: 'upcoming',
  };
}

/** Acrescenta um bloco mantendo a agenda ordenada por horário. */
export function addBlock(blocks: readonly TimeBlock[], block: TimeBlock): TimeBlock[] {
  return sortByStart([...blocks, block]);
}

/** Remove um bloco da agenda. */
export function removeBlock(blocks: readonly TimeBlock[], id: string): TimeBlock[] {
  return blocks.filter((block) => block.id !== id);
}

/** Define a situação de um bloco. */
export function setBlockStatus(
  blocks: readonly TimeBlock[],
  id: string,
  status: BlockStatus,
): TimeBlock[] {
  return blocks.map((block) => (block.id === id ? { ...block, status } : block));
}

/** Blocos já concluídos. */
export function completedBlocks(blocks: readonly TimeBlock[]): TimeBlock[] {
  return blocks.filter((block) => block.status === 'done');
}

/** Próximo bloco ainda não realizado. */
export function nextBlock(blocks: readonly TimeBlock[], now = currentTime(), date = todayIso()): TimeBlock | undefined {
  return sortByStart(blocks).find((block) => block.date === date && effectiveStatus(block, now) === 'upcoming');
}

export function canReschedule(block: TimeBlock, start: string): boolean {
  return isValidTime(start) && durationOf(block) > 0 && toMinutes(start) + durationOf(block) < 1440;
}

/** Verdadeiro quando o horário de fim vem depois do de início. */
export function isValidRange(start: string, end: string): boolean {
  return toMinutes(end) > toMinutes(start);
}

/**
 * Situação real do bloco no momento `now` (HH:MM).
 * Um bloco não concluído cujo horário já passou conta como perdido, mesmo que
 * tenha sido salvo como futuro.
 */
export function effectiveStatus(block: TimeBlock, now: string): BlockStatus {
  if (block.status === 'done') return 'done';
  return toMinutes(block.end) <= toMinutes(now) ? 'missed' : 'upcoming';
}

/** Aplica a situação real a todos os blocos. */
export function withEffectiveStatus(
  blocks: readonly TimeBlock[],
  now: string,
): TimeBlock[] {
  return blocks.map((block) => ({ ...block, status: effectiveStatus(block, now) }));
}

/** Horário sugerido para remarcar: a próxima hora cheia depois de agora. */
export function suggestNewStart(now: string): string {
  return toTime((Math.floor(toMinutes(now) / 60) + 1) * 60);
}

const TAG_ICONS: readonly (readonly [string, IconName])[] = [
  ['estud', 'graduation'],
  ['aprend', 'graduation'],
  ['carreir', 'briefcase'],
  ['trabalh', 'briefcase'],
  ['saúde', 'heart'],
  ['saud', 'heart'],
  ['leitur', 'book'],
  ['projet', 'wrench'],
  ['dev', 'code'],
];

/** Ícone do bloco deduzido da área, com relógio como padrão. */
export function iconForTag(tag: string): IconName {
  const normalized = tag.toLowerCase();
  const match = TAG_ICONS.find(([needle]) => normalized.includes(needle));
  return match?.[1] ?? 'clock';
}

/** Altera título, horário e área de um bloco existente. */
export function editBlock(
  blocks: readonly TimeBlock[],
  id: string,
  title: string,
  start: string,
  end: string,
  tag: string,
): TimeBlock[] {
  return sortByStart(
    blocks.map((block) =>
      block.id === id
        ? {
            ...block,
            title: title.trim(),
            start,
            end,
            tag: tag.trim(),
            icon: iconForTag(tag),
          }
        : block,
    ),
  );
}

/** Verdadeiro para um horário no formato HH:MM válido. */
export function isValidTime(time: string): boolean {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match !== null;
}

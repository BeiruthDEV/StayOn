import { useEffect, useMemo, useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import { AppText, Button, FormRow, NameField, SectionCard, Sheet, TimeWheel } from '@/components';
import {
  daysLabel,
  overlapping,
  suggestStart,
  usedTags,
  weekdayOf,
  weekdayShort,
  WEEK_ORDER,
  type RoutineItem,
  type Weekday,
} from '@/domain/routine';
import { toMinutes } from '@/domain/timeBlock';
import { minutesLabel } from '@/domain/timeRange';
import { useClock } from '@/hooks/useClock';
import { useTimeRange } from '@/hooks/useTimeRange';
import { useRoutine, useToast } from '@/state';

import { DayPicker, TagPicker } from './RoutinePickers';

type RoutineItemSheetProps = {
  visible: boolean;
  /** Bloco em edição. Ausente significa criação. */
  item?: RoutineItem | undefined;
  /** Dia sugerido para o bloco novo: o dia aberto na tela. */
  weekday: Weekday;
  onClose: () => void;
};

type Row = 'days' | 'start' | 'end' | 'tag';

/**
 * Criação e edição de bloco da rotina. Dia, horário e área já vêm preenchidos:
 * para criar basta o nome, e cada linha só abre o seletor dela ao toque.
 */
export function RoutineItemSheet({ visible, item, weekday, onClose }: RoutineItemSheetProps) {
  const { items, addToDays, edit, remove, restore, removeMany } = useRoutine();
  const { showToast } = useToast();
  const { today, time } = useClock();
  const tags = useMemo(() => usedTags(items), [items]);
  const input = useRef<TextInput>(null);

  const [title, setTitle] = useState('');
  const [days, setDays] = useState<Weekday[]>([weekday]);
  const { start, end, minutes, backwards, reset, changeStart, changeEnd } = useTimeRange();
  const [tag, setTag] = useState('');
  const [customTag, setCustomTag] = useState(false);
  const [open, setOpen] = useState<Row | undefined>(undefined);
  const [missing, setMissing] = useState<'title' | 'days' | undefined>(undefined);

  useEffect(() => {
    if (!visible) return;
    setTitle(item?.title ?? '');
    setDays([item?.weekday ?? weekday]);
    reset(
      item?.start ?? suggestStart(items, weekday, weekday === weekdayOf(today) ? time : '07:59'),
      item ? toMinutes(item.end) - toMinutes(item.start) : 60,
    );
    setTag(item?.tag ?? tags[0] ?? 'Estudo');
    setCustomTag(false);
    setOpen(undefined);
    setMissing(undefined);
    // só ao abrir: a rotina e o relógio mudam enquanto o formulário está aberto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, item, weekday]);

  const conflicts = useMemo(
    () => (backwards ? [] : days.flatMap((day) => overlapping(items, day, start, end, item?.id))),
    [backwards, days, start, end, items, item],
  );

  const toggle = (row: Row) => setOpen(open === row ? undefined : row);

  const handleSave = () => {
    if (title.trim() === '') {
      setMissing('title');
      input.current?.focus();
      return;
    }
    if (days.length === 0) {
      setMissing('days');
      setOpen('days');
      return;
    }
    if (backwards) {
      setOpen('end');
      return;
    }

    const draft = { title, start, end, tag: tag.trim() || 'Rotina' };
    if (item) {
      edit(item.id, days[0] ?? item.weekday, draft);
      showToast('Bloco atualizado', () => restore([item]));
    } else {
      const created = addToDays(
        WEEK_ORDER.filter((day) => days.includes(day)),
        draft,
      );
      showToast(
        created.length === 1 ? 'Bloco criado' : `Bloco criado em ${created.length} dias`,
        () => removeMany(created.map((c) => c.id)),
      );
    }
    onClose();
  };

  const handleDelete = () => {
    if (!item) return;
    remove(item.id);
    showToast('Bloco removido da rotina', () => restore([item]));
    onClose();
  };

  const first = conflicts[0];

  return (
    <Sheet
      visible={visible}
      title={item ? 'Editar bloco' : 'Novo bloco'}
      onClose={onClose}
      footer={
        <>
          {/* No rodapé, o aviso continua à vista com um seletor aberto. */}
          {backwards ? (
            <AppText variant="caption" color="danger" accessibilityRole="alert">
              O fim precisa ser depois do início.
            </AppText>
          ) : first ? (
            <AppText variant="caption" color="textMuted" accessibilityRole="alert">
              {conflicts.length === 1
                ? `No mesmo horário de ${first.title} (${weekdayShort(first.weekday)}, ${first.start} a ${first.end}).`
                : `No mesmo horário de ${first.title} e mais ${conflicts.length - 1}.`}{' '}
              Dá para salvar mesmo assim.
            </AppText>
          ) : null}
          <Button
            label={
              item ? 'Salvar' : days.length > 1 ? `Criar em ${days.length} dias` : 'Criar bloco'
            }
            onPress={handleSave}
          />
          {item ? (
            <Button label="Remover da rotina" variant="ghost" onPress={handleDelete} />
          ) : null}
        </>
      }
    >
      <NameField
        ref={input}
        label="Nome do bloco"
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          setMissing(undefined);
        }}
        onFocus={() => setOpen(undefined)}
        error={missing === 'title' ? 'Dê um nome ao bloco' : undefined}
      />

      <SectionCard rows>
        <FormRow
          label={item ? 'Dia' : 'Dias'}
          value={daysLabel(days)}
          open={open === 'days'}
          invalid={missing === 'days'}
          onToggle={() => toggle('days')}
        >
          <DayPicker
            value={days}
            onChange={(next) => {
              setDays(next);
              setMissing(undefined);
            }}
            multiple={!item}
            error={missing === 'days' ? 'Escolha pelo menos um dia' : undefined}
          />
        </FormRow>
        <FormRow
          label="Início"
          value={start}
          open={open === 'start'}
          onToggle={() => toggle('start')}
        >
          <TimeWheel label="Início" value={start} onChange={changeStart} />
        </FormRow>
        <FormRow
          label="Fim"
          value={end}
          detail={backwards ? undefined : minutesLabel(minutes)}
          open={open === 'end'}
          invalid={backwards}
          onToggle={() => toggle('end')}
        >
          <TimeWheel
            label="Fim"
            value={end}
            onChange={changeEnd}
          />
        </FormRow>
        <FormRow
          label="Área"
          value={tag || 'Escolher'}
          open={open === 'tag'}
          onToggle={() => toggle('tag')}
        >
          <TagPicker
            value={tag}
            onChange={setTag}
            suggestions={tags}
            custom={customTag}
            onCustomChange={setCustomTag}
          />
        </FormRow>
      </SectionCard>
    </Sheet>
  );
}

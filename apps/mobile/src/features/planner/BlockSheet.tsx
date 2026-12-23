import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import {
  AppText,
  Button,
  FormRow,
  NameField,
  OptionPicker,
  SectionCard,
  Sheet,
  TimeWheel,
} from '@/components';
import { clashes, type DayPlan } from '@/domain/dayPlan';
import { availableTags } from '@/domain/preferences';
import { durationOf, iconForTag, type TimeBlock } from '@/domain/timeBlock';
import { minutesLabel } from '@/domain/timeRange';
import { useTimeRange } from '@/hooks/useTimeRange';
import { useBlocks, usePreferences, useToast } from '@/state';
import { spacing } from '@/theme';

/** Sugestão com que o formulário abre. */
export type BlockDraft = {
  title?: string;
  tag?: string;
  start: string;
  minutes: number;
  /** Prioridade que está sendo encaixada. */
  taskId?: string | undefined;
};

type BlockSheetProps = {
  visible: boolean;
  /** Bloco em edição. Ausente significa criação. */
  block?: TimeBlock | undefined;
  /** Vale sobre o horário do bloco, para remarcar. */
  draft?: BlockDraft | undefined;
  /** O dia, para avisar de horário ocupado. */
  plan: DayPlan;
  onSaved: () => void;
  onFocus: (block: TimeBlock) => void;
  onClose: () => void;
};

/** Criação e edição de bloco da agenda de hoje. Só o nome precisa ser escrito. */
export function BlockSheet({ visible, block, draft, plan, onSaved, onFocus, onClose }: BlockSheetProps) {
  const { preferences } = usePreferences();
  const { add, edit, remove, restoreBlock, restoreRemoved, complete } = useBlocks();
  const { showToast } = useToast();
  const input = useRef<TextInput>(null);

  const tags = availableTags(preferences);
  const [title, setTitle] = useState('');
  const { start, end, minutes, backwards, reset, changeStart, changeEnd } = useTimeRange();
  const [tag, setTag] = useState('');
  const [open, setOpen] = useState<'start' | 'end' | 'tag' | undefined>(undefined);
  const [unnamed, setUnnamed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(draft?.title ?? block?.title ?? '');
    reset(draft?.start ?? block?.start ?? '08:00', draft?.minutes ?? (block ? durationOf(block) : 60));
    setTag(draft?.tag ?? block?.tag ?? tags[0] ?? '');
    setOpen(undefined);
    setUnnamed(false);
    // só ao abrir: as áreas podem mudar com o formulário aberto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, block, draft]);

  const toggle = (row: 'start' | 'end' | 'tag') => setOpen(open === row ? undefined : row);
  const taken = backwards ? [] : clashes(plan, start, end, block && `block:${block.id}`);
  const first = taken[0];
  // A área de um bloco antigo pode já não estar entre as preferidas.
  const options = tag === '' || tags.includes(tag) ? tags : [tag, ...tags];

  const handleSave = () => {
    if (title.trim() === '') {
      setUnnamed(true);
      input.current?.focus();
      return;
    }
    if (backwards) {
      setOpen('end');
      return;
    }
    if (block) {
      edit(block.id, title, start, end, tag);
      showToast('Bloco atualizado', () => restoreBlock(block));
    } else {
      const created = add(title, start, end, tag, iconForTag(tag), draft?.taskId);
      showToast('Bloco criado', () => remove(created.id));
    }
    onSaved();
    onClose();
  };

  const handleComplete = (target: TimeBlock) => {
    showToast('Bloco concluído', complete(target.id));
    onSaved();
    onClose();
  };

  const handleDelete = (target: TimeBlock) => {
    remove(target.id);
    showToast('Bloco removido', () => restoreRemoved(target));
    onSaved();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title={block ? 'Editar bloco' : 'Novo bloco'}
      onClose={onClose}
      footer={
        <>
          {backwards ? (
            <AppText variant="caption" color="danger" accessibilityRole="alert">
              O fim precisa ser depois do início.
            </AppText>
          ) : first ? (
            <AppText variant="caption" color="textMuted" accessibilityRole="alert">
              No mesmo horário de {first.title} ({first.start} a {first.end}). Dá para salvar mesmo
              assim.
            </AppText>
          ) : null}
          <Button label={block ? 'Salvar' : 'Criar bloco'} onPress={handleSave} />
          {block ? (
            <View style={styles.actions}>
              {block.status === 'done' ? null : (
                <>
                  <Button label="Focar agora" variant="ghost" onPress={() => onFocus(block)} />
                  <Button label="Concluir" variant="ghost" onPress={() => handleComplete(block)} />
                </>
              )}
              <Button label="Remover" variant="ghost" onPress={() => handleDelete(block)} />
            </View>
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
          setUnnamed(false);
        }}
        onFocus={() => setOpen(undefined)}
        error={unnamed ? 'Dê um nome ao bloco' : undefined}
      />

      <SectionCard rows>
        <FormRow label="Início" value={start} open={open === 'start'} onToggle={() => toggle('start')}>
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
          <TimeWheel label="Fim" value={end} onChange={changeEnd} />
        </FormRow>
        <FormRow
          label="Área"
          value={tag || 'Escolher'}
          open={open === 'tag'}
          onToggle={() => toggle('tag')}
        >
          <OptionPicker
            options={options.map((option) => ({ value: option, label: option }))}
            value={tag}
            onChange={setTag}
          />
        </FormRow>
      </SectionCard>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.xl,
    paddingTop: spacing.xs,
  },
});

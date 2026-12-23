import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, OptionPicker, Sheet, TextField } from '@/components';
import { monthOf, shiftMonth } from '@/domain/calendar';
import { longDateLabel } from '@/domain/clock';
import { categoryLabels, type CalendarEvent, type EventCategory } from '@/domain/event';
import { useClock } from '@/hooks/useClock';
import { useEvents, useToast } from '@/state';
import { spacing } from '@/theme';

import { MonthCalendar } from './MonthCalendar';

type EventSheetProps = {
  visible: boolean;
  /** Compromisso em edição. Ausente significa criação. */
  event?: CalendarEvent | undefined;
  /** Data sugerida para um compromisso novo: a escolhida no calendário da tela. */
  date: string;
  onClose: () => void;
};

const CATEGORY_OPTIONS = (Object.keys(categoryLabels) as EventCategory[]).map((value) => ({
  value,
  label: categoryLabels[value],
}));

const NO_MARKS: ReadonlySet<string> = new Set();

/** Formulário de criação, edição e reagendamento de compromisso. */
export function EventSheet({ visible, event, date: suggestedDate, onClose }: EventSheetProps) {
  const { add, edit } = useEvents();
  const { showToast } = useToast();
  const { today } = useClock();

  const [title, setTitle] = useState('');
  const [meta, setMeta] = useState('');
  const [category, setCategory] = useState<EventCategory>('study');
  const [date, setDate] = useState(suggestedDate);
  const [month, setMonth] = useState(() => monthOf(suggestedDate));
  const [pickingDate, setPickingDate] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!visible) return;
    const initialDate = event?.date ?? suggestedDate;
    setTitle(event?.title ?? '');
    setMeta(event?.meta ?? '');
    setCategory(event?.category ?? 'study');
    setDate(initialDate);
    setMonth(monthOf(initialDate));
    setPickingDate(false);
    setError(undefined);
  }, [visible, event, suggestedDate]);

  const handleSave = () => {
    if (title.trim() === '') {
      setError('Dê um nome ao compromisso');
      return;
    }

    if (event) {
      edit(event.id, title, date, category, meta);
      showToast('Compromisso atualizado', () =>
        edit(event.id, event.title, event.date, event.category, event.meta ?? ''),
      );
    } else {
      add(title, date, category, meta);
      showToast('Compromisso criado');
    }
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title={event ? 'Editar compromisso' : 'Novo compromisso'}
      onClose={onClose}
      footer={<Button label={event ? 'Salvar' : 'Criar compromisso'} onPress={handleSave} />}
    >
      <View style={styles.dateRow}>
        <AppText variant="bodyStrong" style={styles.date}>
          {longDateLabel(date)}
        </AppText>
        <Button
          label={pickingDate ? 'Fechar calendário' : 'Mudar data'}
          variant="link"
          onPress={() => setPickingDate(!pickingDate)}
        />
      </View>

      {pickingDate ? (
        <View style={styles.calendar}>
          <MonthCalendar
            year={month.year}
            month={month.month}
            selected={date}
            today={today}
            marked={NO_MARKS}
            onSelect={(next) => {
              setDate(next);
              setMonth(monthOf(next));
              setPickingDate(false);
            }}
            onPreviousMonth={() => setMonth(shiftMonth(month, -1))}
            onNextMonth={() => setMonth(shiftMonth(month, 1))}
          />
        </View>
      ) : null}

      <TextField
        label="Compromisso"
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          if (error !== undefined) setError(undefined);
        }}
        placeholder="Prova de Banco de Dados"
        error={error}
        maxLength={60}
        autoFocus={!event}
      />

      <TextField
        label="Detalhe"
        value={meta}
        onChangeText={setMeta}
        placeholder="Sala B"
        hint="Local, valor ou qualquer observação. Opcional."
        maxLength={40}
      />

      <OptionPicker
        label="Categoria"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={setCategory}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  date: {
    flex: 1,
  },
  calendar: {
    marginBottom: spacing.xxl,
  },
});

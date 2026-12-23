import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  EmptyState,
  IconButton,
  ListRow,
  Screen,
  ScreenHeader,
  SectionCard,
} from '@/components';
import { monthOf, shiftMonth } from '@/domain/calendar';
import { filterEvents, markedDates, type CalendarEvent, type EventCategory } from '@/domain/event';
import { useClock } from '@/hooks/useClock';
import { Icon } from '@/icons';
import { useEvents, useToast } from '@/state';
import { colors, spacing } from '@/theme';

import { EventFilters } from './EventFilters';
import { EventRow } from './EventRow';
import { EventSheet } from './EventSheet';
import { MonthCalendar } from './MonthCalendar';
import { UpNextCard } from './UpNextCard';

/** Tela Datas importantes: calendário, filtros e compromissos com CRUD. */
export function EventsScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { events, remove, restoreRemoved } = useEvents();

  const { today } = useClock();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => monthOf(today));
  const [categories, setCategories] = useState<ReadonlySet<EventCategory>>(new Set());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | undefined>(undefined);

  const visibleEvents = useMemo(
    () => filterEvents(events, categories).filter((event) => event.date >= today),
    [events, categories, today],
  );
  const past = filterEvents(events, categories).filter((event) => event.date < today).reverse();
  const marked = useMemo(() => markedDates(visibleEvents), [visibleEvents]);
  const upNext = visibleEvents[0];

  const toggleCategory = useCallback((category: EventCategory) => {
    setCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  const showMonth = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(`${next.year}-${String(next.month + 1).padStart(2, '0')}-01`);
  };

  const openSheet = (event?: CalendarEvent) => {
    setEditing(event);
    setSheetOpen(true);
  };

  const handleRemove = useCallback(
    (event: CalendarEvent) => {
      remove(event.id);
      showToast('Compromisso removido', () => restoreRemoved(event));
    },
    [remove, restoreRemoved, showToast],
  );

  return (
    <Screen bottomInset={spacing.section}>
      <ScreenHeader
        title="Datas importantes"
        subtitle={
          events.length === 0
            ? 'Nenhum compromisso marcado.'
            : `${events.length} ${events.length === 1 ? 'compromisso' : 'compromissos'} na agenda.`
        }
        action={
          <IconButton
            name="close"
            onPress={() => router.back()}
            accessibilityLabel="Fechar"
            size={22}
          />
        }
      />

      <Button
        label="Novo compromisso"
        onPress={() => openSheet()}
        trailing={<Icon name="plus" size={16} strokeWidth={2} color={colors.text} />}
        style={styles.newEvent}
      />

      <View style={styles.block}>
        <MonthCalendar
          year={month.year}
          month={month.month}
          selected={selected}
          today={today}
          marked={marked}
          onSelect={(date) => {
            setSelected(date);
            setMonth(monthOf(date));
          }}
          onPreviousMonth={() => showMonth(-1)}
          onNextMonth={() => showMonth(1)}
        />
      </View>

      {events.length > 0 ? (
        <View style={styles.block}>
          <EventFilters
            selected={categories}
            onToggle={toggleCategory}
            onSelectAll={() => setCategories(new Set())}
          />
        </View>
      ) : null}

      {upNext ? (
        <View style={styles.block}>
          <UpNextCard
            event={upNext}
            onEdit={() => openSheet(upNext)}
            onRemove={() => handleRemove(upNext)}
          />
        </View>
      ) : null}

      <SectionCard rows>
        <ListRow
          title="Feriados nacionais"
          subtitle="Consulte os feriados do ano"
          onPress={() => router.push('/feriados')}
          leading={<Icon name="calendar" size={20} strokeWidth={1.6} color={colors.text} />}
          trailing={<Icon name="chevronRight" size={18} strokeWidth={1.6} color={colors.textDim} />}
        />
      </SectionCard>

      <SectionCard title="Próximos" rows>

        {events.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Agenda limpa"
            description="Escolha um dia no calendário e toque em Novo compromisso."
          />
        ) : visibleEvents.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Sem compromissos futuros"
            description="Escolha uma data para agendar ou revise os filtros."
          />
        ) : (
          visibleEvents.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              onEdit={() => openSheet(event)}
              onRemove={() => handleRemove(event)}
            />
          ))
        )}
      </SectionCard>

      {past.length > 0 && (
        <SectionCard title="Anteriores" rows>
          {past.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              onEdit={() => openSheet(event)}
              onRemove={() => handleRemove(event)}
            />
          ))}
        </SectionCard>
      )}

      <EventSheet
        visible={sheetOpen}
        event={editing}
        date={selected}
        onClose={() => setSheetOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  newEvent: {
    marginBottom: spacing.screen,
  },
  block: {
    marginBottom: spacing.screen,
  },
});

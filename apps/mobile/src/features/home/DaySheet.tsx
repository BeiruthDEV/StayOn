import { useMemo, useState } from 'react';

import { Button, ListRow, SectionCard, Sheet } from '@/components';
import { computeDayProgress } from '@/domain/dayProgress';
import { formatDateLabel } from '@/domain/event';
import { sessionsOn, totalFocusSeconds } from '@/domain/session';
import type { Task } from '@/domain/task';
import { useEvents, useHabits, useSessions, useTasks } from '@/state';

import { DayFacts } from './DayFacts';
import { PriorityList } from './PriorityList';
import { TodayHabits } from './TodayHabits';
import type { useHomeActions } from './useHomeActions';

type DaySheetProps = {
  visible: boolean;
  today: string;
  actions: ReturnType<typeof useHomeActions>;
  onClose: () => void;
  onNewTask: () => void;
  onEditTask: (task: Task) => void;
};

/** O dia inteiro, um assunto por cartão. */
export function DaySheet({ visible, today, actions, onClose, onNewTask, onEditTask }: DaySheetProps) {
  const { tasks, archived } = useTasks();
  const { habits } = useHabits();
  const { events } = useEvents();
  const { sessions } = useSessions();
  const [showArchive, setShowArchive] = useState(false);

  const progress = computeDayProgress(tasks, habits);
  const focusToday = useMemo(() => sessionsOn(sessions, today), [sessions, today]);

  // O painel cobre a tela: sai da frente antes de levar a outro lugar.
  const leave = <T extends unknown[]>(go: (...args: T) => void) => (...args: T) => {
    onClose();
    go(...args);
  };

  return (
    <Sheet
      visible={visible}
      title="Hoje"
      detail={progress.total > 0 ? progress.label : undefined}
      onClose={onClose}
    >
      <PriorityList
        tasks={tasks}
        onToggleTask={actions.completeTask}
        onOpenTask={leave(actions.openTask)}
        onEditTask={leave(onEditTask)}
        onNewTask={leave(onNewTask)}
      />

      <TodayHabits
        habits={habits.filter((habit) => !habit.paused)}
        onToggleHabit={actions.completeHabit}
        onSeeAll={leave(actions.goToHabits)}
      />

      {archived.length > 0 ? (
        <SectionCard
          title="Tarefas anteriores"
          rows
          action={
            <Button
              label={showArchive ? 'Ocultar' : `Ver ${archived.length}`}
              variant="link"
              onPress={() => setShowArchive(!showArchive)}
            />
          }
        >
          {showArchive
            ? archived.map((task) => (
              <ListRow
                key={task.id}
                title={task.title}
                subtitle={task.completedOn ? formatDateLabel(task.completedOn) : 'Sem data'}
                onPress={() => leave(onEditTask)(task)}
              />
            ))
            : null}
        </SectionCard>
      ) : null}

      <DayFacts
        sessions={focusToday.length}
        seconds={totalFocusSeconds(focusToday)}
        event={events.find((event) => event.date >= today)}
        onSeeInsights={leave(actions.goToInsights)}
        onSeeDates={leave(actions.goToDates)}
      />
    </Sheet>
  );
}

import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, HeroTitle, IconButton, Screen } from '@/components';
import { longDateLabel } from '@/domain/clock';
import { buildDayFlow, type DayItem } from '@/domain/dayFlow';
import { availableTags } from '@/domain/preferences';
import type { Task } from '@/domain/task';
import { useFocusSession } from '@/features/focus/useFocusSession';
import { TaskSheet } from '@/features/tasks';
import { useClock } from '@/hooks/useClock';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useBlocks, useHabits, usePreferences, useTasks, useToast } from '@/state';
import { spacing } from '@/theme';

import { DaySheet } from './DaySheet';
import { EmptyDay } from './EmptyDay';
import { NextItems } from './NextItems';
import { NowItem } from './NowItem';
import { PullHandle } from './PullHandle';
import { Rise } from './Rise';
import { useHomeActions } from './useHomeActions';

/**
 * Tela inicial: responde "o que eu faço agora?". O dia corre como uma letra de
 * música — o feito em cima, o agora em destaque, o resto embaixo. Quanto tempo
 * dedicar é assunto da tela Foco.
 */
export function HomeScreen() {
  const { tasks, add } = useTasks();
  const { habits } = useHabits();
  const { blocks } = useBlocks();
  const { preferences } = usePreferences();
  const { showToast } = useToast();
  const actions = useHomeActions();
  const session = useFocusSession();
  const reducedMotion = useReducedMotion();
  const { today, time } = useClock();

  const [picked, setPicked] = useState<string | undefined>(undefined);
  const [finished, setFinished] = useState<readonly string[]>([]);
  const [dayOpen, setDayOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>(undefined);

  const { done, now, next } = useMemo(
    () => buildDayFlow({ tasks, habits, blocks, time, picked, finished }),
    [tasks, habits, blocks, time, picked, finished],
  );

  const inSession = session.status !== 'idle';
  const current = inSession ? 'session' : (now?.key ?? 'end');
  // Só sobe quando a linha de cima é a que acabou de ser concluída aqui.
  const last = done.at(-1);
  const advanced = last !== undefined && last.key === finished.at(-1);
  const still = reducedMotion || !advanced;

  const complete = (item: DayItem) => {
    setFinished((keys) => [...keys.filter((key) => key !== item.key), item.key]);
    setPicked(undefined);
    actions.complete(item);
  };

  const openTask = (task?: Task) => {
    setEditing(task);
    setTaskOpen(true);
  };

  const waiting = inSession && now ? [now, ...next] : next;

  return (
    <View style={styles.root}>
      <Screen glow={0.9} contentStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="supporting" color="textMuted">
            {longDateLabel(today)}
          </AppText>
          <IconButton
            name="plus"
            variant="soft"
            onPress={() => openTask()}
            accessibilityLabel="Nova tarefa"
          />
        </View>

        {done.slice(-2).map((item) => (
          <Rise key={item.key} from={56} scale={1.7} still={still || item !== last}>
            <AppText variant="queueDone" color="textFaint" numberOfLines={1} style={styles.done}>
              {item.title}
            </AppText>
          </Rise>
        ))}

        <Rise key={current} from={110} scale={0.6} still={still} style={styles.now}>
          {inSession ? (
            <>
              <HeroTitle>{session.label === '' ? 'Sessão livre' : session.label}</HeroTitle>
              <AppText color="textMuted" style={styles.detail}>
                {session.status === 'paused' ? 'Sessão pausada' : 'Você está em foco'}
              </AppText>
              <Button
                label={session.status === 'paused' ? 'Voltar à sessão pausada' : 'Ver sessão em andamento'}
                onPress={actions.goToFocus}
                style={styles.action}
              />
            </>
          ) : now ? (
            <NowItem item={now} onComplete={() => complete(now)} onFocus={() => actions.focusOn(now)} />
          ) : done.length > 0 ? (
            <>
              <HeroTitle>Tudo feito por hoje.</HeroTitle>
              <AppText color="textMuted" style={styles.detail}>
                {done.length === 1 ? 'Uma coisa concluída.' : `${done.length} coisas concluídas.`}
              </AppText>
              <Button
                label="Adicionar mais uma"
                variant="secondary"
                onPress={() => openTask()}
                style={styles.action}
              />
            </>
          ) : (
            <EmptyDay
              onAdd={(title) => {
                add(title, availableTags(preferences)[0] ?? '');
                showToast('Tarefa criada');
              }}
              onCreateHabit={actions.goToHabits}
            />
          )}
        </Rise>

        <Rise key={`next:${current}`} from={52} still={still} style={styles.next}>
          <NextItems
            items={waiting}
            onPick={(item) => setPicked(item.key)}
            onSeeAll={() => setDayOpen(true)}
          />
        </Rise>

        <PullHandle onOpen={() => setDayOpen(true)} />
      </Screen>

      <DaySheet
        visible={dayOpen}
        today={today}
        actions={actions}
        onClose={() => setDayOpen(false)}
        onNewTask={() => openTask()}
        onEditTask={openTask}
      />
      <TaskSheet visible={taskOpen} task={editing} onClose={() => setTaskOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
  },
  done: {
    textDecorationLine: 'line-through',
    marginBottom: spacing.md,
  },
  now: {
    marginTop: spacing.xxl,
  },
  detail: {
    marginTop: spacing.lg,
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: spacing.screen,
  },
  next: {
    marginTop: spacing.section,
  },
});

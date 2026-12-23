import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { canToggleHabit, type Habit } from '@/domain/habit';
import type { Task } from '@/domain/task';
import type { DayItem } from '@/domain/dayFlow';
import { useBlocks, useHabits, useTasks, useToast } from '@/state';

/**
 * Handlers da Home: conclusão com desfazer e navegação.
 * Mantém as telas livres de regra de negócio.
 */
export function useHomeActions() {
  const router = useRouter();
  const { showToast } = useToast();
  const { toggleTask, restoreTask } = useTasks();
  const { toggleHabit, restoreHabit } = useHabits();
  const { complete: completeBlock } = useBlocks();

  const completeTask = useCallback(
    (task: Task) => {
      toggleTask(task.id);
      if (!task.done) {
        showToast('Tarefa concluída', () => restoreTask(task.id, false));
      }
    },
    [toggleTask, restoreTask, showToast],
  );

  const completeHabit = useCallback(
    (habit: Habit) => {
      if (!canToggleHabit(habit)) return;
      toggleHabit(habit.id);
      if (!habit.done) {
        showToast('Hábito concluído', () => restoreHabit(habit.id, false));
      }
    },
    [toggleHabit, restoreHabit, showToast],
  );

  /** Conclui o que estiver em destaque, seja tarefa, hábito ou bloco. */
  const complete = (item: DayItem) => {
    if (item.kind === 'task') completeTask(item.source);
    else if (item.kind === 'habit') completeHabit(item.source);
    else showToast('Bloco concluído', completeBlock(item.source.id));
  };

  /** Leva para a tela Foco já com a tarefa ou o bloco escolhido. */
  const focusOn = (item: DayItem) =>
    router.navigate({
      pathname: '/focus',
      params: item.kind === 'block' ? { blockId: item.source.id } : { taskId: item.source.id },
    });

  const openTask = (task: Task) =>
    router.push({ pathname: '/task/[id]', params: { id: task.id } });

  const goToFocus = useCallback(() => router.navigate('/focus'), [router]);
  const goToInsights = useCallback(() => router.navigate('/insights'), [router]);
  const goToHabits = useCallback(() => router.navigate('/habits'), [router]);
  const goToDates = useCallback(() => router.navigate('/dates'), [router]);

  return {
    completeTask,
    completeHabit,
    complete,
    focusOn,
    openTask,
    goToFocus,
    goToInsights,
    goToHabits,
    goToDates,
  };
}

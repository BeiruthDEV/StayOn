import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Checkbox, EmptyState, ListRow, SectionHeader } from '@/components';
import type { Task } from '@/domain/task';

type PriorityListProps = {
  tasks: readonly Task[];
  onToggleTask: (task: Task) => void;
  /** Abre o formulário de edição — disparado pelo toque longo. */
  onEditTask: (task: Task) => void;
};

/** Seção "Prioridades" com as tarefas do dia. */
export function PriorityList({ tasks, onToggleTask, onEditTask }: PriorityListProps) {
  const router = useRouter();

  return (
    <View>
      <SectionHeader title="Prioridades" style={styles.header} />
      {tasks.length === 0 ? (
        <EmptyState
          icon="check"
          title="Sem prioridades hoje"
          description="Toque em + para escrever a primeira tarefa do dia."
        />
      ) : null}

      {tasks.map((task) => (
        <ListRow
          key={task.id}
          title={task.title}
          completed={task.done}
          strikethrough={task.done}
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
          onLongPress={() => onEditTask(task)}
          leadingAction={
            <Pressable
              onPress={() => onToggleTask(task)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 6 }}
              accessibilityRole="checkbox"
              aria-checked={task.done}
              accessibilityLabel={`Concluir tarefa ${task.title}`}
            >
              <Checkbox checked={task.done} />
            </Pressable>
          }
          trailing={
            <AppText variant="tag" color="textDim">
              {task.tag}
            </AppText>
          }
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 22,
    marginBottom: 4,
  },
});

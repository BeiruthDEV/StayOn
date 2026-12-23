import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, EmptyState, Screen } from '@/components';
import { formatDateLabel } from '@/domain/event';
import { useFocusSession } from '@/features/focus/useFocusSession';
import { Icon } from '@/icons';
import { useTasks, useToast } from '@/state';
import { colors, spacing } from '@/theme';

import { TaskSheet } from './TaskSheet';

/** Detalhe da tarefa: situação, foco nela, conclusão e edição. */
export function TaskDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tasks, archived, toggleTask, restoreTask } = useTasks();
  const { showToast } = useToast();
  const session = useFocusSession();
  const [editing, setEditing] = useState(false);

  const task = tasks.find((item) => item.id === id) ?? archived.find((item) => item.id === id);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!task) {
    return (
      <Screen>
        <EmptyState
          icon="info"
          title="Tarefa não encontrada"
          description="Ela pode ter sido removida deste aparelho."
          action={<Button label="Voltar ao início" onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }

  const handleToggle = () => {
    toggleTask(task.id);
    if (!task.done) showToast('Tarefa concluída', () => restoreTask(task.id, false));
  };

  return (
    <Screen bottomInset={spacing.section}>
      <AppText variant="display" style={styles.title}>
        {task.title}
      </AppText>

      <Card style={styles.details}>
        <Detail label="Situação" value={statusLabel(task.done, task.completedOn)} />
        {task.tag !== '' ? <Detail label="Área" value={task.tag} /> : null}
      </Card>

      {task.done ? null : session.status === 'idle' ? (
        <Button
          label="Focar nesta tarefa"
          onPress={() => router.navigate({ pathname: '/focus', params: { taskId: task.id } })}
          trailing={<Icon name="play" size={16} strokeWidth={1.8} color={colors.onLight} />}
          style={styles.action}
        />
      ) : (
        <Button
          label="Ver sessão em andamento"
          onPress={() => router.navigate('/focus')}
          style={styles.action}
        />
      )}

      <Button
        label={task.done ? 'Reabrir tarefa' : 'Concluir tarefa'}
        variant="secondary"
        onPress={handleToggle}
        style={styles.action}
      />

      <Button
        label="Editar ou remover"
        variant="ghost"
        onPress={() => setEditing(true)}
        style={styles.edit}
      />

      <TaskSheet
        visible={editing}
        task={task}
        onClose={() => setEditing(false)}
        onRemoved={leave}
      />
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="body" color="textMuted">
        {label}
      </AppText>
      <AppText variant="bodyStrong" style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

function statusLabel(done: boolean, completedOn: string | undefined): string {
  if (!done) return 'Pendente';
  return completedOn ? `Concluída em ${formatDateLabel(completedOn)}` : 'Concluída';
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.section,
  },
  details: {
    marginBottom: spacing.section,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xxl,
    paddingVertical: spacing.md,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  action: {
    marginBottom: spacing.xl,
  },
  edit: {
    alignSelf: 'center',
    marginTop: spacing.md,
  },
});

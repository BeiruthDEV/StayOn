import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Chip, ProgressRing, Screen, StatTile } from '@/components';
import { useClock } from '@/hooks/useClock';
import { elapsedPercent, formatRemaining } from '@/domain/focusSession';
import { sessionsOn } from '@/domain/session';
import { durationOf, nextBlock, effectiveStatus, type TimeBlock } from '@/domain/timeBlock';
import { durationLabel } from '@/domain/usage';
import { Icon } from '@/icons';
import { useBlockedApps, useBlocks, usePreferences, useSessions, useTasks, useToast } from '@/state';
import { colors, spacing } from '@/theme';

import { SessionControls } from './SessionControls';
import { SessionSetup } from './SessionSetup';
import { useFocusSession } from './useFocusSession';

/** Tela Foco: monta a sessão, roda o cronômetro e grava no histórico. */
export function FocusScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { blocks } = useBlocks();
  const { sessions } = useSessions();
  const { preferences } = usePreferences();
  const blocked = useBlockedApps();

  const session = useFocusSession();

  const { today, time } = useClock();
  const { tasks } = useTasks();
  const { blockId, taskId } = useLocalSearchParams<{ blockId?: string; taskId?: string }>();
  const selected = blocks.find((block) => block.id === blockId && effectiveStatus(block, time) === 'upcoming');
  const suggested = selected ?? nextBlock(blocks, time, today);
  const todaySessions = useMemo(() => sessionsOn(sessions, today), [sessions, today]);
  const mode = blocked.enabled ? preferences.interventionLevel : 'Cronômetro';

  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState(String(preferences.sessionMinutes));
  const [error, setError] = useState<string | undefined>(undefined);

  /** Rótulo da sessão salva; o campo do formulário só vale antes de começar. */
  const runningLabel = session.label === '' ? 'Sessão livre' : session.label;

  useEffect(() => {
    setMinutes(String(preferences.sessionMinutes));
  }, [preferences.sessionMinutes]);

  // Vindo de uma tarefa, o campo já chega preenchido. O parâmetro é consumido
  // aqui para não sobrescrever o que a pessoa digitar depois.
  useFocusEffect(
    useCallback(() => {
      if (taskId === undefined) return;
      const task = tasks.find((item) => item.id === taskId);
      if (task) setLabel(task.title);
      router.setParams({ taskId: undefined });
    }, [taskId, tasks, router]),
  );

  const start = useCallback((duration: number, title: string, id?: string) => {
    if (!blocked.enabled && blocked.packages.length > 0) {
      showToast('Somente cronômetro. Confira as permissões em Apps bloqueados.');
    }
    setError(undefined);
    session.start(duration, title || 'Sessão livre', id);
  }, [session, blocked.enabled, blocked.packages.length, showToast]);

  const handleStart = useCallback(() => {
    const parsed = Number(minutes);

    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 180) {
      setError('Escolha entre 1 e 180 minutos');
      return;
    }

    start(parsed, label.trim());
  }, [minutes, label, start]);

  const handleUseBlock = (block: TimeBlock) => {
    start(durationOf(block), block.title, block.id);
  };

  // Enquanto a sessão salva não chega do disco, qualquer tela seria a errada.
  if (!session.hydrated) return <Screen scroll={false}>{null}</Screen>;

  if (session.status === 'idle') {
    return (
      <Screen bottomInset={spacing.section}>
        <SessionSetup
          label={label}
          onChangeLabel={setLabel}
          minutes={minutes}
          onChangeMinutes={(value) => {
            setMinutes(value);
            setError(undefined);
          }}
          error={error}
          block={suggested}
          onUseBlock={handleUseBlock}
          onStart={handleStart}
          todayCount={todaySessions.length}
          blockedCount={blocked.enabled ? blocked.packages.length : 0}
          onOpenBlocked={
            blocked.available ? () => router.navigate('/blocked-apps') : undefined
          }
        />
      </Screen>
    );
  }

  const running = session.status === 'running';
  const finished = session.remaining === 0;

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.topBar}>
        <Chip label={`${mode} · ${Math.round(session.total / 60)} min`} />

        <Chip
          label={finished ? 'Concluída' : running ? 'Em foco' : 'Pausada'}
          tone="outline"
          leading={
            <Icon
              name={running ? 'focus' : 'pause'}
              size={14}
              strokeWidth={1.7}
              color={running ? colors.accent : colors.textDim}
            />
          }
        />
      </View>

      <AppText variant="display" style={styles.goal}>
        {runningLabel}
      </AppText>

      <View style={styles.ring}>
        <ProgressRing percent={elapsedPercent(session.total, session.remaining)} active={running}>
          <AppText variant="display" style={styles.countdown}>
            {formatRemaining(session.remaining)}
          </AppText>
          <AppText variant="caption" color="textDim">
            {finished ? 'Tempo esgotado' : 'Restante'}
          </AppText>
        </ProgressRing>
      </View>

      <SessionControls
        running={running}
        onToggleRunning={session.togglePause}
        onExtend={session.extend}
        onFinish={session.stop}
      />

      <View style={styles.stats}>
        <StatTile label="Interrupções" value={String(session.pauses)} />
        <StatTile
          label="Focado até agora"
          value={durationLabel(session.elapsed)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.xxl,
    justifyContent: 'space-between',
    paddingBottom: spacing.section,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  goal: {
    textAlign: 'center',
  },
  ring: {
    alignItems: 'center',
  },
  countdown: {
    fontSize: 46,
    letterSpacing: -1,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
});

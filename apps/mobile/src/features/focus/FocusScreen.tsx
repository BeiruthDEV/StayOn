import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, IconButton, Progress, Screen, TabBarSpace } from '@/components';
import { useClock } from '@/hooks/useClock';
import { sameTitle } from '@/domain/dayPlan';
import { elapsedPercent, isHappening, minutesFor } from '@/domain/focusSession';
import { sessionsOn } from '@/domain/session';
import { effectiveStatus } from '@/domain/timeBlock';
import { hourLabel } from '@/domain/timeRange';
import { durationLabel } from '@/domain/usage';
import { useBlockedApps, useBlocks, usePreferences, useSessions, useTasks, useToast } from '@/state';
import { colors, radius, spacing } from '@/theme';

import { Countdown } from './Countdown';
import { PillButton, SessionControls } from './SessionControls';
import { SessionSetup } from './SessionSetup';
import { SubjectSheet, type Subject } from './SubjectSheet';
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
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // Com a sessão aberta a tela é só dela; o botão de voltar leva ao Início.
  const navigation = useNavigation();
  const sessionOpen = session.hydrated && session.status !== 'idle';
  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: sessionOpen ? { display: 'none' } : undefined });
  }, [navigation, sessionOpen]);

  const { today, time } = useClock();
  const { tasks } = useTasks();
  const { blockId, taskId } = useLocalSearchParams<{ blockId?: string; taskId?: string }>();
  const todaySessions = useMemo(() => sessionsOn(sessions, today), [sessions, today]);
  const mode = blocked.enabled ? preferences.interventionLevel : 'Cronômetro';

  // Ausente até a pessoa escolher: enquanto isso vale o bloco de agora.
  const [chosen, setChosen] = useState<Subject | undefined>(undefined);
  const [picked, setPicked] = useState<number | undefined>(undefined);
  const [choosing, setChoosing] = useState(false);

  const chosenBlock =
    chosen?.kind === 'block'
      ? blocks.find((item) => item.id === chosen.id && item.status !== 'done')
      : undefined;
  const block =
    chosen === undefined || chosen.kind === 'block'
      ? (chosenBlock ?? blocks.find((item) => isHappening(item, time)))
      : undefined;
  const title = block?.title ?? (chosen?.kind === 'text' ? chosen.title : undefined);
  const minutes = picked ?? (block ? minutesFor(block, time) : preferences.sessionMinutes);

  /** Rótulo da sessão salva; o campo do formulário só vale antes de começar. */
  const runningLabel = session.label === '' ? 'Sessão livre' : session.label;

  const choose = useCallback((subject: Subject) => {
    setChosen(subject);
    // O bloco traz o próprio tempo; nos outros casos fica o que já estava.
    if (subject.kind === 'block') setPicked(undefined);
  }, []);

  // Vindo de outra tela, a sessão já chega com o assunto. O parâmetro é
  // consumido aqui para não desfazer o que a pessoa escolher depois.
  useFocusEffect(
    useCallback(() => {
      if (taskId === undefined && blockId === undefined) return;
      const task = tasks.find((item) => item.id === taskId);
      if (blockId !== undefined) choose({ kind: 'block', id: blockId });
      else if (task) choose({ kind: 'text', title: task.title });
      router.setParams({ taskId: undefined, blockId: undefined });
    }, [taskId, blockId, tasks, router, choose]),
  );

  const handleStart = () => {
    if (!blocked.enabled && blocked.packages.length > 0) {
      showToast('Somente cronômetro. Confira as permissões em Apps bloqueados.');
    }
    // Uma sessão mais curta que o bloco não o conclui: ainda falta parte dele.
    const covers = block !== undefined && minutes >= minutesFor(block, time);
    session.start(minutes, title ?? 'Sessão livre', covers ? block.id : undefined);
    // Na volta, o bloco pede só o que ainda faltar dele.
    if (block) setPicked(undefined);
  };

  // Enquanto a sessão salva não chega do disco, qualquer tela seria a errada.
  if (!session.hydrated) return <Screen scroll={false}>{null}</Screen>;

  if (session.status === 'idle') {
    const detail = block
      ? isHappening(block, time)
        ? `na sua agenda até as ${hourLabel(block.end)}`
        : effectiveStatus(block, time) === 'missed'
          ? 'ficou para trás hoje'
          : `na sua agenda às ${hourLabel(block.start)}`
      : title === undefined
        ? 'ou comece sem escolher'
        : tasks.some((task) => sameTitle(task.title, title))
          ? 'das suas prioridades'
          : 'toque para trocar';

    return (
      <>
        <Screen glow={0.9} bottomInset={spacing.xl} contentStyle={styles.setup}>
          <SessionSetup
            ordinal={todaySessions.length + 1}
            title={title}
            detail={detail}
            onOpenSubject={() => setChoosing(true)}
            minutes={minutes}
            onChangeMinutes={setPicked}
            time={time}
            onStart={handleStart}
            onOpenBlocked={
              blocked.available ? () => router.navigate('/blocked-apps') : undefined
            }
          />
        </Screen>
        <SubjectSheet
          visible={choosing}
          time={time}
          current={
            block
              ? { kind: 'block', id: block.id }
              : title === undefined
                ? { kind: 'free' }
                : { kind: 'text', title }
          }
          onChoose={choose}
          onClose={() => setChoosing(false)}
        />
      </>
    );
  }

  const running = session.status === 'running';
  const finished = session.remaining === 0;
  const wide = width > height;
  const pauses =
    session.pauses === 0
      ? 'sem pausas'
      : `${session.pauses} ${session.pauses === 1 ? 'pausa' : 'pausas'}`;

  return (
    <TabBarSpace.Provider value={0}>
      <Screen
        glow={running ? 1 : 0.4}
        bottomInset={insets.bottom + spacing.section}
        contentStyle={[styles.content, wide && styles.contentWide]}
      >
        <View style={styles.topBar}>
          <View style={styles.side}>
            <IconButton
              name="chevronLeft"
              variant="soft"
              onPress={() => router.navigate('/')}
              accessibilityLabel="Voltar ao início"
            />
          </View>

          <View style={[styles.status, !running && styles.statusPaused]}>
            <AppText variant="captionMedium" color={running ? 'onLight' : 'text'}>
              {finished ? 'Concluída' : running ? 'Em foco' : 'Pausada'}
            </AppText>
          </View>

          <View style={[styles.side, styles.sideEnd]}>
            <PillButton
              compact
              label="Encerrar"
              accessibilityLabel="Encerrar antes"
              onPress={session.stop}
            />
          </View>
        </View>

        <View style={styles.clock}>
          <AppText variant="supporting" color="textDim">
            <AppText variant="supportingStrong">{todaySessions.length + 1}ª</AppText> sessão de hoje
          </AppText>
          <Countdown remaining={session.remaining} running={running} />
        </View>

        <View style={[styles.footer, wide && styles.footerWide]}>
          <View style={[styles.info, wide && styles.infoWide]}>
            <AppText variant="sectionTitle" numberOfLines={2} style={!wide && styles.centered}>
              <AppText variant="sectionTitle" color={running ? 'accent' : 'textFaint'}>
                {'•  '}
              </AppText>
              {runningLabel}
            </AppText>
            <AppText variant="caption" color="textDim" style={styles.meta}>
              {`${Math.round(session.total / 60)} min · ${mode}`}
            </AppText>

            <View style={styles.progress}>
              <Progress
                percent={elapsedPercent(session.total, session.remaining)}
                tone={running ? 'accent' : 'neutral'}
              />
            </View>
            <AppText variant="caption" color="textDim" style={styles.meta}>
              {`${durationLabel(session.elapsed)} de foco · ${pauses}`}
            </AppText>
          </View>

          <SessionControls
            running={running}
            onToggleRunning={session.togglePause}
            onExtend={session.extend}
          />
        </View>
      </Screen>
    </TabBarSpace.Provider>
  );
}

const styles = StyleSheet.create({
  setup: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    gap: spacing.section,
    justifyContent: 'space-between',
    maxWidth: 1100,
  },
  contentWide: {
    gap: spacing.xxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  // Os dois lados crescem igual, e o estado fica no centro exato.
  side: {
    flex: 1,
    alignItems: 'flex-start',
  },
  sideEnd: {
    alignItems: 'flex-end',
  },
  status: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.fillLight,
  },
  statusPaused: {
    backgroundColor: colors.surfaceRaised,
  },
  clock: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.section,
  },
  footerWide: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  info: {
    alignItems: 'center',
  },
  infoWide: {
    flexShrink: 1,
    alignItems: 'flex-start',
  },
  centered: {
    textAlign: 'center',
  },
  meta: {
    marginTop: spacing.xs,
  },
  progress: {
    flexDirection: 'row',
    width: 160,
    marginTop: spacing.screen,
    marginBottom: spacing.md,
  },
});

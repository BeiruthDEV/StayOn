import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';

import { AppText, Button } from '@/components';
import { MAX_MINUTES, MIN_MINUTES, isValidDuration } from '@/domain/focusSession';
import { toMinutes, toTime } from '@/domain/timeBlock';
import { Icon } from '@/icons';
import { colors, fontFamily, motion, spacing } from '@/theme';

import { BlockingCard } from './BlockingCard';
import { TimeRuler } from './TimeRuler';

const CHEVRON = 20;

type SessionSetupProps = {
  /** Qual sessão do dia será esta. */
  ordinal: number;
  /** No que focar. Ausente enquanto nada foi escolhido. */
  title: string | undefined;
  /** De onde veio o título, ou o que fazer sem ele. */
  detail: string;
  onOpenSubject: () => void;
  minutes: number;
  onChangeMinutes: (minutes: number) => void;
  /** Hora atual, HH:MM. */
  time: string;
  onStart: () => void;
  /** Ausente onde o bloqueio não existe, como na versão web. */
  onOpenBlocked?: (() => void) | undefined;
};

/** Passo anterior ao cronômetro. Já abre pronto: só falta começar. */
export function SessionSetup({
  ordinal,
  title,
  detail,
  onOpenSubject,
  minutes,
  onChangeMinutes,
  time,
  onStart,
  onOpenBlocked,
}: SessionSetupProps) {
  const { width, height } = useWindowDimensions();
  // Em celular baixo tudo aperta, para o botão de começar caber sem rolar.
  const compact = height < 700;
  // Existe só enquanto a pessoa digita; fora disso vale `minutes`.
  const [typed, setTyped] = useState<string | undefined>(undefined);
  const invalid = typed !== undefined && !isValidDuration(Number(typed));

  const text = typed ?? String(minutes);
  const size =
    Math.max(96, Math.min(width * 0.5, height * (compact ? 0.17 : 0.23), 230)) * (text.length > 2 ? 0.8 : 1);
  const endsAt = toTime(toMinutes(time) + minutes);

  const type = (value: string) => {
    const digits = value.replace(/\D/g, '');
    setTyped(digits);
    if (isValidDuration(Number(digits))) onChangeMinutes(Number(digits));
  };

  return (
    <>
      <AppText variant="supporting" color="textMuted" style={[styles.header, compact && styles.headerCompact]}>
        {ordinal}ª sessão de hoje
      </AppText>

      <Pressable
        onPress={onOpenSubject}
        accessibilityRole="button"
        accessibilityLabel={title === undefined ? `No que focar? ${detail}` : `${title}, ${detail}. Trocar`}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <View style={styles.subject}>
          <AppText
            variant="display"
            color={title === undefined ? 'textMuted' : 'text'}
            numberOfLines={compact ? 1 : 2}
            style={styles.title}
          >
            {title ?? 'No que focar?'}
          </AppText>
          <Icon name="chevronRight" size={CHEVRON} strokeWidth={1.8} color={colors.textDim} />
        </View>
        <AppText variant="supporting" color="textMuted" style={styles.detail}>
          {detail}
        </AppText>
      </Pressable>

      {/* O número e a régua que o muda andam juntos. */}
      <View style={[styles.duration, compact && styles.durationCompact]}>
        <View style={styles.time}>
          <TextInput
            value={text}
            onChangeText={type}
            onBlur={() => {
              if (!invalid) setTyped(undefined);
            }}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            selectionColor={colors.accent}
            allowFontScaling={false}
            accessibilityLabel="Tempo da sessão, em minutos"
            style={[styles.number, { height: size * 0.98, fontSize: size, letterSpacing: size * -0.045 }]}
          />
          {invalid ? (
            <AppText variant="supporting" color="danger" accessibilityRole="alert">
              Escolha entre {MIN_MINUTES} e {MAX_MINUTES} minutos
            </AppText>
          ) : (
            <AppText variant="supporting" color="textMuted">
              {minutes === 1 ? 'minuto' : 'minutos'} · termina às{' '}
              <AppText variant="supportingStrong">{endsAt}</AppText>
            </AppText>
          )}
        </View>

        <TimeRuler
          minutes={minutes}
          onChange={(next) => {
            setTyped(undefined);
            onChangeMinutes(next);
          }}
        />
      </View>

      <View style={[styles.footer, compact && styles.footerCompact]}>
        {onOpenBlocked ? <BlockingCard endsAt={endsAt} onPress={onOpenBlocked} /> : null}
        <Button label="Começar" onPress={onStart} disabled={invalid} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 44,
    paddingTop: spacing.md,
    textAlign: 'center',
  },
  headerCompact: {
    minHeight: 32,
    paddingTop: 0,
  },
  subject: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
    // Compensa a seta: quem fica no centro é o texto.
    paddingLeft: CHEVRON + spacing.sm,
  },
  title: {
    flexShrink: 1,
    textAlign: 'center',
  },
  detail: {
    textAlign: 'center',
  },
  duration: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.section,
    paddingTop: spacing.section,
  },
  durationCompact: {
    gap: spacing.xs,
    paddingTop: spacing.md,
  },
  time: {
    alignItems: 'center',
    gap: spacing.md,
  },
  number: {
    width: '100%',
    padding: 0,
    textAlign: 'center',
    color: colors.text,
    fontFamily: fontFamily.light,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    gap: spacing.xl,
    marginTop: spacing.section,
  },
  footerCompact: {
    gap: spacing.md,
    marginTop: 0,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});

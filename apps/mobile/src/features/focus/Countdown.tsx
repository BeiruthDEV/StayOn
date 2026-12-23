import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components';
import { colors, fontFamily, spacing } from '@/theme';

type CountdownProps = {
  /** Segundos restantes. */
  remaining: number;
  running: boolean;
};

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * O tempo restante ocupando a tela: minutos em branco e segundos em âmbar
 * recuado, que esfriam quando a sessão pausa. Empilhado no celular em pé e
 * lado a lado quando a tela é mais larga do que alta.
 */
export function Countdown({ remaining, running }: CountdownProps) {
  const { width, height } = useWindowDimensions();
  const wide = width > height;

  const safe = Math.max(0, Math.round(remaining));
  const minutes = pad(Math.floor(safe / 60));
  const seconds = pad(safe % 60);

  const limit = wide ? Math.min(width * 0.24, height * 0.42) : Math.min(width * 0.62, height * 0.27);
  // Acima de 99 minutos entra um terceiro algarismo na mesma largura.
  const size = Math.min(limit, 300) * (minutes.length > 2 ? 0.72 : 1);

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={`Restam ${minutes}:${seconds}`}
      style={[styles.root, wide && styles.wide]}
    >
      <Digits value={minutes} unit="min" size={size} color={colors.text} />
      <Digits
        value={seconds}
        unit="s"
        size={size * 0.64}
        color={running ? colors.accentDim : colors.textFaint}
      />
    </View>
  );
}

function Digits({
  value,
  unit,
  size,
  color,
}: {
  value: string;
  unit: string;
  size: number;
  color: string;
}) {
  return (
    <View style={styles.digits}>
      {/* O número já é proporcional à tela; ampliar a fonte o cortaria. */}
      <Text
        allowFontScaling={false}
        style={[
          styles.number,
          { color, fontSize: size, lineHeight: size * 0.92, letterSpacing: size * -0.03 },
        ]}
      >
        {value}
      </Text>
      <AppText variant="caption" color="textDim" style={[styles.unit, { top: size * 0.12 }]}>
        {unit}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
  },
  wide: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 40,
  },
  digits: {
    flexDirection: 'row',
  },
  number: {
    fontFamily: fontFamily.light,
    // Algarismos de largura fixa: o número não dança a cada segundo.
    fontVariant: ['tabular-nums'],
  },
  unit: {
    position: 'absolute',
    left: '100%',
    marginLeft: spacing.xs,
  },
});

import { useContext } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, BottomFade, TabBarSpace } from '@/components';
import { colors, motion, radius, spacing } from '@/theme';

type Option = { key: string; label: string; selected?: boolean };

type BottomTrayProps = {
  label: string;
  options: readonly Option[];
  /** Presente quando se escolhe uma entre várias; ausente quando cada uma é uma ação. */
  choice?: boolean;
  onPress: (key: string) => void;
};

const FADE = 44;
const BACKING = 0.94;

/** Altura que a bandeja ocupa acima da navegação. */
export const TRAY_HEIGHT = 92;

/** Opções que descansam no pé da tela, logo acima da navegação. */
export function BottomTray({ label, options, choice = false, onPress }: BottomTrayProps) {
  const tabBar = useContext(TabBarSpace);

  return (
    <View style={[styles.root, { paddingBottom: tabBar + spacing.md }]}>
      {/* O dia some antes de chegar ao rótulo, para os textos não se misturarem. */}
      <View style={styles.fade}>
        <BottomFade height={FADE} strength={BACKING} />
      </View>
      <View style={styles.backing} />
      <View style={styles.column}>
        <AppText variant="caption" color="textDim" style={styles.label}>
          {label}
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          role={choice ? 'radiogroup' : undefined}
          aria-label={choice ? label : undefined}
          contentContainerStyle={styles.options}
        >
          {options.map((option) => (
            <Pressable
              key={option.key}
              onPress={() => onPress(option.key)}
              accessibilityRole={choice ? 'radio' : 'button'}
              aria-checked={choice ? option.selected === true : undefined}
              style={({ pressed }) => [
                styles.option,
                option.selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <AppText
                variant="supporting"
                color={option.selected ? 'onLight' : 'text'}
                numberOfLines={1}
              >
                {option.label}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  fade: {
    position: 'absolute',
    top: -FADE,
    left: 0,
    right: 0,
    height: FADE,
    pointerEvents: 'none',
  },
  backing: {
    ...StyleSheet.absoluteFillObject,
    opacity: BACKING,
    backgroundColor: colors.background,
    pointerEvents: 'none',
  },
  column: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  label: {
    marginBottom: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  options: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  option: {
    minHeight: 44,
    maxWidth: 240,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    // Opaco: o dia rola por trás.
    backgroundColor: colors.tray,
  },
  selected: {
    backgroundColor: colors.fillLight,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});

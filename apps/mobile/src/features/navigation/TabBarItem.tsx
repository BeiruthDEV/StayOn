import { useEffect, useState } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components';
import { colors, radius } from '@/theme';

import { TabIcon, type TabIconName } from './TabIcon';

type TabBarItemProps = {
  title: string;
  icon: TabIconName;
  /** Foto no lugar do ícone, no Perfil. */
  photo?: string | undefined;
  focused: boolean;
  left: number;
  width: number;
  still: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
  onPress: () => void;
  onLongPress: () => void;
};

const NATIVE_DRIVER = Platform.OS !== 'web';
/** Quanto o ícone sobe para dar lugar ao nome. */
const RISE = 8;

/** Aba: só o ícone em repouso; ao ser escolhida, ele sobe e o nome aparece. */
export function TabBarItem({ title, icon, photo, focused, left, width, still, ...handlers }: TabBarItemProps) {
  const [open] = useState(() => new Animated.Value(focused ? 1 : 0));

  useEffect(() => {
    const toValue = focused ? 1 : 0;
    if (still) {
      open.setValue(toValue);
      return;
    }
    Animated.spring(open, {
      toValue,
      stiffness: 260,
      damping: 24,
      mass: 1,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [focused, still, open]);

  const translateY = open.interpolate({ inputRange: [0, 1], outputRange: [0, -RISE] });
  const labelY = open.interpolate({ inputRange: [0, 1], outputRange: [6, 0] });

  return (
    <Pressable
      {...handlers}
      accessibilityRole="tab"
      accessibilityLabel={title}
      aria-selected={focused}
      style={[styles.item, { left, width }]}
    >
      <Animated.View style={{ transform: [{ translateY }] }}>
        {photo ? (
          <Image source={{ uri: photo }} style={[styles.photo, focused && styles.photoFocused]} />
        ) : (
          <TabIcon name={icon} active={focused} />
        )}
      </Animated.View>
      <Animated.View
        style={[styles.label, { opacity: open, transform: [{ translateY: labelY }] }]}
        aria-hidden
      >
        <AppText variant="tabLabelActive" numberOfLines={1}>
          {title}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    bottom: 10,
    left: -8,
    right: -8,
    alignItems: 'center',
  },
  photo: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
  },
  photoFocused: {
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
});

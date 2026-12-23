import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { initials, type Preferences } from '@/domain/preferences';
import { Icon } from '@/icons';
import { colors, motion, radius } from '@/theme';

type AvatarProps = {
  preferences: Pick<Preferences, 'name' | 'photo'>;
};

/** Foto do perfil, ou as iniciais enquanto não houver uma. */
function Avatar({ preferences }: AvatarProps) {
  return (
    <View style={styles.root}>
      {preferences.photo ? (
        <Image
          source={{ uri: preferences.photo }}
          style={styles.photo}
          accessibilityLabel="Foto de perfil"
        />
      ) : (
        <AppText variant="title" style={styles.initials}>
          {initials(preferences)}
        </AppText>
      )}
    </View>
  );
}

const SIZE = 104;

const styles = StyleSheet.create({
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: colors.background,
    backgroundColor: colors.tray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: motion.pressedOpacity },
  root: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    width: SIZE,
    height: SIZE,
  },
  initials: {
    fontSize: 38,
    lineHeight: 46,
  },
});

export function PhotoButton({ preferences, onPress, disabled }: AvatarProps & {
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={preferences.photo ? 'Trocar foto de perfil' : 'Escolher foto de perfil'}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Avatar preferences={preferences} />
      <View style={styles.camera}>
        <Icon name="camera" size={16} strokeWidth={1.7} color={colors.text} />
      </View>
    </Pressable>
  );
}

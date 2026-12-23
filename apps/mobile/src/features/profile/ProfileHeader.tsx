import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { usePreferences, useToast } from '@/state';
import { colors, motion, radius, spacing } from '@/theme';

import { PhotoButton } from './Avatar';
import { pickPhoto } from './pickPhoto';

/** Quem usa o app: foto, nome e áreas, no centro e sem cartão. */
export function ProfileHeader({ onEdit }: { onEdit: () => void }) {
  const router = useRouter();
  const { preferences, setPhoto } = usePreferences();
  const { showToast } = useToast();
  const [picking, setPicking] = useState(false);

  const changePhoto = async () => {
    setPicking(true);
    try {
      const chosen = await pickPhoto();
      if (chosen) setPhoto(chosen);
    } catch {
      showToast('Não consegui ler essa imagem');
    } finally {
      setPicking(false);
    }
  };

  return (
    <View style={styles.root}>
      <PhotoButton preferences={preferences} onPress={changePhoto} disabled={picking} />

      <AppText variant="title" numberOfLines={1} style={styles.name} accessibilityRole="header">
        {preferences.name.trim() || 'Sem nome'}
      </AppText>

      <Pressable
        onPress={() => router.navigate('/onboarding')}
        accessibilityRole="button"
        accessibilityLabel="Áreas de foco"
        hitSlop={8}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <AppText variant="supporting" color="textMuted" style={styles.areas}>
          {preferences.focusAreas.length > 0
            ? preferences.focusAreas.join(' · ')
            : 'Escolher áreas de foco'}
        </AppText>
      </Pressable>

      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
      >
        <AppText variant="captionMedium">Editar perfil</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    marginBottom: spacing.section,
  },
  name: {
    maxWidth: '100%',
    marginTop: spacing.xl,
    fontSize: 38,
    lineHeight: 46,
    letterSpacing: -1.3,
  },
  areas: {
    textAlign: 'center',
  },
  edit: {
    marginTop: spacing.xl,
    minHeight: 40,
    paddingHorizontal: spacing.section,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});

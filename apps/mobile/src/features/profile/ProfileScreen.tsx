import Constants from 'expo-constants';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText, Button, Screen, Sheet } from '@/components';
import { useStorage } from '@/storage';
import { spacing } from '@/theme';

import { ActivityTiles } from './ActivityTiles';
import { BlockingSettings } from './BlockingSettings';
import { FocusTimeCard } from './FocusTimeCard';
import { LegalSection } from './LegalSection';
import { ProfileHeader } from './ProfileHeader';
import { ProfileSheet } from './ProfileSheet';

/** Tela Perfil: quem usa o app, o que acompanha e o que o app bloqueia. */
export function ProfileScreen() {
  const { erase } = useStorage();
  const [confirm, setConfirm] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <Screen bottomInset={spacing.section}>
      <ProfileHeader onEdit={() => setSheetOpen(true)} />
      <ActivityTiles />
      <BlockingSettings />
      <FocusTimeCard />
      <LegalSection />

      <Button label="Apagar todos os dados" variant="danger" onPress={() => setConfirm(true)} />
      <AppText variant="caption" color="textDim" style={styles.version}>
        StayOn · versão {Constants.expoConfig?.version ?? '1.0.0'} · Gratuito
      </AppText>

      <Sheet visible={confirm} title="Apagar todos os dados?" onClose={() => setConfirm(false)}>
        <AppText>Isso encerra o foco e remove tarefas, hábitos, rotinas, agenda, histórico, reflexões, seleção de apps e perfil. Não dá para desfazer.</AppText>
        <Button label="Cancelar" variant="ghost" style={styles.sheetAction} onPress={() => setConfirm(false)} />
        <Button label="Apagar definitivamente" variant="danger" style={styles.sheetAction} onPress={erase} />
      </Sheet>
      <ProfileSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  version: {
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  sheetAction: {
    marginTop: spacing.section,
  },
});

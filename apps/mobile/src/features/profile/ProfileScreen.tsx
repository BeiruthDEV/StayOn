import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import {
  AppText,
  Card,
  Button,
  Sheet,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
} from '@/components';
import { Icon } from '@/icons';
import { useBlockedApps, usePreferences } from '@/state';
import { useStorage } from '@/storage';
import { colors, spacing } from '@/theme';

import { ProfileIdentity } from './ProfileIdentity';
import { ProfileSheet } from './ProfileSheet';

const INTERVENTION_LEVELS = ['Suave', 'Rígido'] as const;

/** Tela Perfil: identidade, preferências de foco, dados e informações do app. */
export function ProfileScreen() {
  const router = useRouter();
  const { erase } = useStorage();
  const { preferences, setInterventionLevel } = usePreferences();
  const [confirm, setConfirm] = useState(false);
  const blocked = useBlockedApps();

  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <Screen bottomInset={spacing.section}>
      <ProfileIdentity preferences={preferences} onEdit={() => setSheetOpen(true)} />

      <SectionHeader title="Foco" style={styles.sectionHeader} />

      <ListRow
        title="Áreas de foco"
        subtitle={
          preferences.focusAreas.length === 0
            ? 'Nenhuma escolhida'
            : preferences.focusAreas.join(', ')
        }
        onPress={() => router.navigate('/onboarding')}
        leading={<Icon name="target" size={20} strokeWidth={1.6} color={colors.textMuted} />}
        trailing={<Icon name="chevronRight" size={16} strokeWidth={1.6} color={colors.textDim} />}
      />

      <ListRow
        title="Duração padrão da sessão"
        subtitle="Usada quando não há bloco planejado"
        onPress={() => setSheetOpen(true)}
        leading={<Icon name="stopwatch" size={20} strokeWidth={1.6} color={colors.textMuted} />}
        trailing={
          <AppText variant="caption" color="textDim">
            {preferences.sessionMinutes} min
          </AppText>
        }
      />

      {blocked.available && <ListRow
        title="Apps bloqueados"
        subtitle={
          blocked.packages.length === 0
            ? 'Nenhum escolhido'
            : `${blocked.packages.length} ${blocked.packages.length === 1 ? 'aplicativo' : 'aplicativos'}`
        }
        onPress={() => router.navigate('/blocked-apps')}
        leading={<Icon name="ban" size={20} strokeWidth={1.6} color={colors.textMuted} />}
        trailing={<Icon name="chevronRight" size={16} strokeWidth={1.6} color={colors.textDim} />}
      />}

      <ListRow
        title="Hábitos"
        subtitle="Criar, pausar e remover"
        onPress={() => router.navigate('/habits')}
        leading={<Icon name="check" size={20} strokeWidth={1.6} color={colors.textMuted} />}
        trailing={<Icon name="chevronRight" size={16} strokeWidth={1.6} color={colors.textDim} />}
      />

      {blocked.available && <Card style={styles.card}>
        <AppText variant="bodyStrong">Nível de intervenção</AppText>
        <AppText variant="caption" color="textDim" style={styles.cardNote}>
          Rígido leva você à tela inicial. Suave só avisa e deixa você
          decidir.
        </AppText>
        <View style={styles.segmented}>
          <SegmentedControl
            options={INTERVENTION_LEVELS}
            value={preferences.interventionLevel}
            onChange={setInterventionLevel}
          />
        </View>
      </Card>}

      <SectionHeader title="Seus dados" style={styles.sectionHeaderSpaced} />

      <Card>
        <AppText variant="supporting" color="textMuted">
          Um perfil local por aparelho. Quem acessar este perfil poderá ver os registros.
          {Platform.OS === 'web'
            ? ' Os dados e a chave ficam neste navegador. Limpar os dados do site ou usar uma janela privada pode apagar o histórico.'
            : ' Os registros são cifrados e a chave fica no cofre do sistema.'}
          {' '}Ao consultar feriados, o StayOn envia o ano à BrasilAPI.
        </AppText>
      </Card>

      <ListRow
        title="Apagar todos os dados"
        subtitle="Deixa o aplicativo vazio, como na primeira abertura"
        onPress={() => setConfirm(true)}
        leading={<Icon name="trash" size={20} strokeWidth={1.6} color={colors.danger} />}
        style={styles.destructive}
      />

      <SectionHeader title="Sobre" style={styles.sectionHeaderSpaced} />

      <Card>
        <View style={styles.aboutRow}>
          <AppText variant="body" color="textMuted">
            Preço
          </AppText>
          <AppText variant="bodyStrong" color="success">
            Gratuito
          </AppText>
        </View>
        <View style={styles.aboutRow}>
          <AppText variant="body" color="textMuted">
            Perfil
          </AppText>
          <AppText variant="bodyStrong">Local</AppText>
        </View>
        <View style={styles.aboutRow}>
          <AppText variant="body" color="textMuted">
            Versão
          </AppText>
          <AppText variant="bodyStrong">{Constants.expoConfig?.version ?? '1.0.0'}</AppText>
        </View>
      </Card>

      <Sheet visible={confirm} title="Apagar todos os dados?" onClose={() => setConfirm(false)}>
        <AppText>Isso encerra o foco e remove tarefas, hábitos, rotinas, agenda, histórico, reflexões, seleção de apps e perfil. Não dá para desfazer.</AppText>
        <Button label="Cancelar" variant="ghost" style={styles.sectionHeaderSpaced} onPress={() => setConfirm(false)} />
        <Button label="Apagar definitivamente" variant="danger" style={styles.sectionHeaderSpaced} onPress={erase} />
      </Sheet>
      <ProfileSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    marginBottom: spacing.md,
  },
  sectionHeaderSpaced: {
    marginTop: spacing.section,
    marginBottom: spacing.xxl,
  },
  card: {
    marginTop: spacing.xxl,
  },
  cardNote: {
    marginTop: spacing.xxs,
  },
  segmented: {
    marginTop: spacing.xxl,
  },
  destructive: {
    marginTop: spacing.md,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
});

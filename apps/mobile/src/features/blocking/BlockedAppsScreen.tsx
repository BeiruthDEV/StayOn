import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AmberGlass,
  AppText,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListRow,
  Screen,
  SectionCard,
  Sheet,
} from '@/components';
import { Icon } from '@/icons';
import { useBlockedApps, type InstalledApp } from '@/state';
import { colors, fontFamily, motion, radius, spacing } from '@/theme';

import { ACCESSIBILITY_INTRO, AccessibilityFacts } from './AccessibilityFacts';
import { AppRow } from './AppRow';
import { BlockingConsent } from './BlockingConsent';

type Item =
  | { kind: 'title'; key: string; title: string }
  | { kind: 'app'; key: string; app: InstalledApp; blocked: boolean; first: boolean; last: boolean };

/** Escolha dos aplicativos que ficam barrados enquanto a sessão corre. */
export function BlockedAppsScreen() {
  const router = useRouter();
  const { packages, consent, setConsent, available, hasPermission, openSettings, listApps, toggle } = useBlockedApps();

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [apps, setApps] = useState<readonly InstalledApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [granted, setGranted] = useState(false);
  const [filter, setFilter] = useState('');
  const [explaining, setExplaining] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!available || !consent) {
      setApps([]);
      return;
    }
    let active = true;
    setLoading(true);
    setFailed(false);

    void listApps().then((list) => {
      if (!active) return;
      setApps(list);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [listApps, available, consent, attempt]);

  // A permissão é concedida nos ajustes do sistema, fora daqui. Reler a cada
  // volta ao primeiro plano é o que faz o aviso sumir assim que ela é dada.
  useEffect(() => {
    const ler = () => setGranted(hasPermission());

    ler();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') ler();
    });

    return () => subscription.remove();
  }, [hasPermission]);

  /** Os bloqueados vêm primeiro; o resto segue em ordem alfabética. */
  const items = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const found = apps.filter((app) => app.label.toLowerCase().includes(term));
    const section = (title: string, blocked: boolean): Item[] => {
      const list = found.filter((app) => packages.includes(app.packageName) === blocked);
      if (list.length === 0) return [];
      return [
        { kind: 'title', key: title, title },
        ...list.map((app, index): Item => ({
          kind: 'app',
          key: app.packageName,
          app,
          blocked,
          first: index === 0,
          last: index === list.length - 1,
        })),
      ];
    };
    return [...section('Bloqueados', true), ...section('Outros apps', false)];
  }, [apps, filter, packages]);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const nav = (title?: string) => (
    <View style={styles.nav}>
      <IconButton
        name="chevronLeft"
        variant="soft"
        onPress={leave}
        accessibilityLabel="Voltar"
      />
      {title ? <AppText variant="sectionTitle">{title}</AppText> : null}
      <View style={styles.navSide} />
    </View>
  );

  if (!available) {
    return (
      <Screen bottomInset={spacing.section}>
        {nav('Bloqueio')}
        <SectionCard>
          <EmptyState
            icon="ban"
            title="Só no StayOn do Android"
            description="O bloqueio depende de um serviço do sistema que só existe no Android, no aplicativo instalado no aparelho. O resto do StayOn funciona normalmente."
          />
        </SectionCard>
      </Screen>
    );
  }

  if (!consent) {
    return (
      <Screen bottomInset={insets.bottom + spacing.screen} contentStyle={styles.fill}>
        {nav()}
        <BlockingConsent onAccept={() => setConsent(true)} onDecline={leave} />
      </Screen>
    );
  }

  const count = packages.length;
  const one = count === 1;
  const lead =
    count === 0
      ? 'apps bloqueados.\nEscolha os que mais te distraem'
      : granted
        ? `${one ? 'app fica' : 'apps ficam'} de fora\nenquanto você foca`
        : `${one ? 'app escolhido' : 'apps escolhidos'},\nmas ainda ${one ? 'liberado' : 'liberados'}`;

  // O cabeçalho vai como elemento, e não como componente, para o campo de busca
  // não perder o foco a cada tecla.
  const header = (
    <View>
      {nav('Bloqueio')}

      <View style={styles.hero}>
        <AppText style={styles.count} color={granted && count > 0 ? 'text' : 'textFaint'}>
          {count}
        </AppText>
        <AppText variant="sectionTitle" color="textMuted" style={styles.lead}>
          {lead}
        </AppText>
      </View>

      {granted ? null : (
        <Card style={styles.permission}>
          <View style={styles.permissionText}>
            <AppText variant="bodyStrong">Ative a Acessibilidade</AppText>
            <AppText variant="caption" color="textMuted" style={styles.permissionDetail}>
              Sem ela, só o cronômetro funciona. Nos ajustes, procure StayOn na lista.
            </AppText>
          </View>
          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            accessibilityLabel="Ativar nos ajustes do sistema"
            style={({ pressed }) => [styles.activate, pressed && styles.pressed]}
          >
            <AmberGlass radius={22} />
            <AppText variant="captionMedium">
              Ativar
            </AppText>
          </Pressable>
        </Card>
      )}

      <View style={styles.search}>
        <Icon name="search" size={18} strokeWidth={1.7} color={colors.textFaint} />
        <TextInput
          value={filter}
          onChangeText={setFilter}
          placeholder="Buscar app"
          placeholderTextColor={colors.textFaint}
          accessibilityLabel="Buscar app"
          autoCorrect={false}
          selectionColor={colors.accent}
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <AppText variant="supporting" color="textDim" style={styles.notice}>
          Lendo os aplicativos instalados…
        </AppText>
      ) : failed ? (
        <SectionCard>
          <EmptyState
            icon="info"
            title="Não consegui listar os apps"
            description="Tente de novo em instantes."
            action={<Button label="Tentar de novo" onPress={() => setAttempt(attempt + 1)} />}
          />
        </SectionCard>
      ) : items.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon="search"
            title="Nada encontrado"
            description="Nenhum aplicativo instalado com esse nome."
          />
        </SectionCard>
      ) : null}
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      <AppText variant="caption" color="textDim" style={styles.sectionTitle}>
        Privacidade
      </AppText>
      <SectionCard rows>
        <ListRow
          title="Como usamos a Acessibilidade"
          onPress={() => setExplaining(true)}
          leading={<Icon name="shield" size={20} strokeWidth={1.6} color={colors.textMuted} />}
          trailing={<Icon name="chevronRight" size={16} strokeWidth={1.8} color={colors.textDim} />}
        />
        <Pressable
          onPress={() => setConsent(false)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.revoke, pressed && styles.pressed]}
        >
          <AppText color="danger">Retirar consentimento</AppText>
        </Pressable>
      </SectionCard>
      <AppText variant="caption" color="textDim" style={styles.footnote}>
        Retirar o consentimento também limpa a sua seleção.
      </AppText>
    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.key}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Ligar um app o leva para o topo; a lista não pula sob o dedo.
        maintainVisibleContentPosition={KEEP_POSITION}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.section }}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        renderItem={({ item }) =>
          item.kind === 'title' ? (
            <AppText variant="caption" color="textDim" style={styles.sectionTitle}>
              {item.title}
            </AppText>
          ) : (
            <AppRow
              app={item.app}
              blocked={item.blocked}
              first={item.first}
              last={item.last}
              onToggle={() => toggle(item.app.packageName)}
            />
          )
        }
      />

      <Sheet visible={explaining} title="Acessibilidade" onClose={() => setExplaining(false)}>
        <AppText variant="supporting" color="textMuted" style={styles.explanation}>
          {ACCESSIBILITY_INTRO}
        </AppText>
        <AccessibilityFacts />
      </Sheet>
    </Screen>
  );
}

const KEEP_POSITION = { minIndexForVisible: 0 };

const styles = StyleSheet.create({
  fill: {
    flexGrow: 1,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
  },
  // Do tamanho do botão de voltar, para o título ficar no centro exato.
  navSide: {
    width: 44,
  },
  hero: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.section,
  },
  count: {
    fontFamily: fontFamily.light,
    fontSize: 96,
    lineHeight: 104,
    letterSpacing: -4,
  },
  lead: {
    fontFamily: fontFamily.regular,
    lineHeight: 25,
  },
  permission: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  permissionText: {
    flex: 1,
    minWidth: 0,
  },
  permissionDetail: {
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  activate: {
    minHeight: 44,
    paddingHorizontal: spacing.screen,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    height: 48,
    paddingLeft: spacing.xxl,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingRight: spacing.xxl,
    borderRadius: radius.pill,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  notice: {
    marginTop: spacing.section,
    textAlign: 'center',
  },
  sectionTitle: {
    marginTop: spacing.section,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.md,
  },
  footer: {
    marginTop: spacing.xs,
  },
  revoke: {
    paddingVertical: 17,
  },
  footnote: {
    marginTop: -spacing.md,
    marginHorizontal: spacing.md,
  },
  explanation: {
    marginBottom: spacing.xl,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});

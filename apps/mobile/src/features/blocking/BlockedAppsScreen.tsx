import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, FlatList, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Checkbox,
  EmptyState,
  IconButton,
  ListRow,
  Screen,
  ScreenHeader,
  TextField,
} from '@/components';
import { useBlockedApps, type InstalledApp } from '@/state';
import { spacing } from '@/theme';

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

  const visible = useMemo(() => {
    const termo = filter.trim().toLowerCase();
    if (termo === '') return apps;
    return apps.filter((app) => app.label.toLowerCase().includes(termo));
  }, [apps, filter]);

  const fechar = (
    <IconButton name="close" onPress={() => router.back()} accessibilityLabel="Fechar" size={22} />
  );

  if (!available) {
    return (
      <Screen bottomInset={spacing.section}>
        <ScreenHeader title="Apps bloqueados" action={fechar} />
        <EmptyState
          icon="ban"
          title="Só no StayOn do Android"
          description="O bloqueio depende de um serviço do sistema que só existe no Android, no aplicativo instalado no aparelho. O resto do StayOn funciona normalmente."
        />
      </Screen>
    );
  }

  if (!consent) {
    return (
      <Screen bottomInset={spacing.section}>
        <ScreenHeader title="Bloqueio opcional" action={fechar} />
        <Card>
          <AppText variant="bodyStrong">Como funciona a Acessibilidade</AppText>
          <AppText color="textMuted" style={styles.permissionText}>
            Com sua autorização, o StayOn consulta a lista de aplicativos para você escolher quais evitar.
            O serviço de Acessibilidade recebe o identificador do app que abre, sem ler o conteúdo da tela.
            Durante o foco, o modo Rígido volta à tela inicial e o Suave mostra um aviso.
          </AppText>
          <AppText color="textMuted" style={styles.permissionText}>
            A seleção fica no aparelho até você removê-la. O serviço guarda os pacotes selecionados,
            o modo e o fim da sessão. Não enviamos essa lista nem o histórico de janelas a terceiros.
            Você pode desativar o serviço nos ajustes de Acessibilidade do Android a qualquer momento.
          </AppText>
        </Card>
        <Button label="Aceitar e escolher apps" onPress={() => setConsent(true)} style={styles.permissionButton} />
        <Button label="Continuar sem bloqueio" variant="ghost" onPress={() => router.back()} style={styles.permissionButton} />
      </Screen>
    );
  }

  // Um aparelho comum tem mais de cem aplicativos: a lista só monta os visíveis.
  // O cabeçalho vai como elemento, e não como componente, para o campo de busca
  // não perder o foco a cada tecla.
  const header = (
    <View>
      <ScreenHeader
        title="Apps bloqueados"
        subtitle={
          packages.length === 0
            ? 'Nenhum app escolhido ainda.'
            : `${packages.length} ${packages.length === 1 ? 'app barrado' : 'apps barrados'} durante a sessão.`
        }
        action={fechar}
      />

      {granted ? null : (
        <Card style={styles.permission}>
          <AppText variant="bodyStrong">Falta a permissão</AppText>
          <AppText variant="supporting" color="textMuted" style={styles.permissionText}>
            Para intervir, o StayOn precisa do serviço de Acessibilidade. Nos
            ajustes, procure StayOn na lista e ative.
          </AppText>
          <Button
            label="Abrir ajustes do sistema"
            onPress={openSettings}
            style={styles.permissionButton}
          />
        </Card>
      )}

      <Button variant="ghost" label="Retirar consentimento e limpar seleção"
        onPress={() => setConsent(false)} style={styles.permission} />
      {failed && <Button label="Falha ao listar. Tentar novamente" onPress={() => setAttempt(attempt + 1)} />}
      <TextField label="Procurar" value={filter} onChangeText={setFilter} placeholder="Instagram" />

      {loading ? (
        <AppText variant="supporting" color="textDim">
          Lendo os aplicativos instalados…
        </AppText>
      ) : null}

      {!failed && !loading && visible.length === 0 ? (
        <EmptyState
          icon="ban"
          title="Nada encontrado"
          description="Nenhum aplicativo instalado com esse nome."
        />
      ) : null}

    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={visible}
        extraData={packages}
        keyExtractor={(app) => app.packageName}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        renderItem={({ item }) => {
          const checked = packages.includes(item.packageName);
          return (
            <ListRow
              title={item.label}
              subtitle={item.packageName}
              checked={checked}
              onPress={() => toggle(item.packageName)}
              leading={<Checkbox checked={checked} />}
            />
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: spacing.section,
  },
  permission: {
    marginBottom: spacing.section,
  },
  permissionText: {
    marginTop: spacing.sm,
  },
  permissionButton: {
    marginTop: spacing.xxl,
  },
});

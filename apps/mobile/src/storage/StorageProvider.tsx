import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

import StayOnBlocker from '../../modules/stay-on-blocker';
import { AppText, Button } from '@/components';
import { colors, spacing } from '@/theme';
import { openStorage, wipeStorage, type LocalStorage } from './storage';

type Context = { store: LocalStorage; erase: () => void };
const StorageContext = createContext<Context | null>(null);

export function useStorage() {
  const ctx = useContext(StorageContext);
  if (!ctx) throw new Error('Armazenamento ainda não iniciado');
  return ctx;
}

type Status = 'loading' | 'ready' | 'loadError' | 'confirmWipe' | 'saveError' | 'clearing' | 'clearError';

export function StorageProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [store, setStore] = useState<LocalStorage>();
  const opening = useRef<ReturnType<typeof openStorage> | null>(null);

  useEffect(() => {
    if (status !== 'loading') {
      void SplashScreen.hideAsync().catch(() => undefined);
      return;
    }
    let active = true;
    opening.current ??= openStorage(() => setStatus('saveError'));
    opening.current.then((db) => {
      if (active) {
        setStore(db);
        setStatus('ready');
      }
    }).catch(() => {
      if (active) {
        opening.current = null;
        setStatus('loadError');
      }
    });
    return () => { active = false; };
  }, [status]);

  const erase = useCallback(async () => {
    if (status === 'clearing') return;
    setStatus('clearing');
    try {
      StayOnBlocker?.stopBlocking();
      await (store ? store.clear() : wipeStorage());
      opening.current = null;
      setStore(undefined);
      setStatus('loading');
    } catch {
      setStatus('clearError');
    }
  }, [store, status]);

  if (store && (status === 'ready' || status === 'saveError')) {
    return (
      <StorageContext.Provider value={{ store, erase }}>
        {status === 'saveError' && (
          <View style={styles.warning} accessibilityRole="alert">
            <AppText color="danger">Alterações pendentes. Mantenha o app aberto e libere espaço.</AppText>
            <Button label="Tentar salvar" onPress={() => {
              setStatus('ready');
              void store.retry();
            }} />
          </View>
        )}
        {children}
      </StorageContext.Provider>
    );
  }

  return (
    <View style={styles.center}>
      {status === 'loadError' ? (
        <>
          <AppText>Não foi possível abrir os dados. Verifique o armazenamento e o acesso do navegador aos dados locais. Evite limpar o aparelho.</AppText>
          <Button label="Tentar novamente" onPress={() => setStatus('loading')} />
          <Button label="Apagar os dados e recomeçar" variant="ghost" style={styles.alternative} onPress={() => setStatus('confirmWipe')} />
        </>
      ) : status === 'confirmWipe' ? (
        <>
          <AppText variant="title">Apagar tudo e recomeçar?</AppText>
          <AppText color="textMuted">
            Tarefas, hábitos, rotina, agenda, histórico e perfil deste aparelho serão removidos. Não dá para desfazer.
            Use só se tentar novamente não resolver.
          </AppText>
          <Button label="Apagar definitivamente" variant="danger" onPress={erase} />
          <Button label="Voltar" variant="ghost" style={styles.alternative} onPress={() => setStatus('loadError')} />
        </>
      ) : status === 'clearError' ? (
        <>
          <AppText>Exclusão incompleta. Parte dos dados pode ainda estar no aparelho.</AppText>
          <Button label="Concluir exclusão" onPress={erase} />
        </>
      ) : <AppText>{status === 'clearing' ? 'Apagando dados…' : 'Abrindo StayOn…'}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', backgroundColor: colors.background, padding: spacing.section, gap: spacing.xxl },
  alternative: { alignSelf: 'center' },
  warning: { backgroundColor: colors.surface, padding: spacing.section, gap: spacing.md },
});

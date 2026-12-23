import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AppState } from 'react-native';
import { storageKeys, usePersistentState } from '@/storage';

import { usePreferences } from './PreferencesProvider';

import StayOnBlocker, { type InstalledApp } from '../../modules/stay-on-blocker';

export type { InstalledApp };

type BlockedAppsContextValue = {
  /** Pacotes escolhidos para serem barrados durante a sessão. */
  packages: readonly string[];
  enabled: boolean;
  consent: boolean;
  setConsent: (allow: boolean) => void;
  /** Se este build traz o módulo nativo de bloqueio. */
  available: boolean;
  /** Se a permissão de acessibilidade está concedida agora. */
  hasPermission: () => boolean;
  /** Abre a tela de acessibilidade do sistema. */
  openSettings: () => void;
  /** Aplicativos que a pessoa pode escolher, em ordem alfabética. */
  listApps: () => Promise<readonly InstalledApp[]>;
  /** Ícone real do aplicativo, como imagem, ou null se não houver. */
  loadIcon: (packageName: string) => Promise<string | null>;
  /** Entra ou sai da lista de bloqueio. */
  toggle: (packageName: string) => void;
  /**
   * Liga o bloqueio até o horário informado, em milissegundos. O rigor vem do
   * nível de intervenção escolhido no Perfil.
   */
  startBlocking: (endsAt: number) => void;
  /** Libera tudo antes da hora, quando a sessão é encerrada na mão. */
  stopBlocking: () => void;
};

const BlockedAppsContext = createContext<BlockedAppsContextValue | null>(null);

/** A lista começa vazia: só bloqueia o que a pessoa escolher. */
const NO_APPS: readonly string[] = [];

/**
 * Única fronteira do aplicativo com o módulo nativo de bloqueio.
 *
 * Concentrar o acesso aqui significa que a verificação de existência do módulo
 * acontece num lugar só: nas telas o bloqueio é apenas mais um estado, e onde
 * ele não existe cada chamada simplesmente não faz nada.
 */
export function BlockedAppsProvider({ children }: { children: React.ReactNode }) {
  const { value: packages, setValue } = usePersistentState<readonly string[]>(
    storageKeys.blockedApps,
    NO_APPS,
  );
  const { value: consent, setValue: saveConsent } = usePersistentState(storageKeys.blockingConsent, false);
  const [permission, setPermission] = useState(false);
  const hasPermission = useCallback(() => consent && !!StayOnBlocker?.isAccessibilityEnabled(), [consent]);
  useEffect(() => {
    const refresh = () => setPermission(hasPermission());
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [hasPermission]);

  const setConsent = useCallback((allow: boolean) => {
    if (!allow) {
      StayOnBlocker?.stopBlocking();
      setValue(NO_APPS);
    }
    saveConsent(allow);
  }, [saveConsent, setValue]);
  const enabled = consent && permission && packages.length > 0;
  const { preferences } = usePreferences();
  const strict = preferences.interventionLevel === 'Rígido';

  const toggle = useCallback(
    (packageName: string) =>
      setValue((current) =>
        current.includes(packageName)
          ? current.filter((item) => item !== packageName)
          : [...current, packageName],
      ),
    [setValue],
  );

  const startBlocking = useCallback(
    (endsAt: number) => {
      if (!enabled || !hasPermission()) {
        StayOnBlocker?.stopBlocking();
        return;
      }
      StayOnBlocker?.startBlocking([...packages], endsAt, strict);
    },
    [packages, strict, enabled, hasPermission],
  );

  const stopBlocking = useCallback(() => StayOnBlocker?.stopBlocking(), []);

  const openSettings = useCallback(() => { if (consent) StayOnBlocker?.openAccessibilitySettings(); }, [consent]);

  const listApps = useCallback(
    async (): Promise<readonly InstalledApp[]> => consent ? (await StayOnBlocker?.listInstalledApps()) ?? [] : [],
    [consent],
  );

  // O ícone não muda enquanto o app está aberto: cada um é pedido uma vez só.
  const [icons] = useState(() => new Map<string, Promise<string | null>>());
  const loadIcon = useCallback(
    (packageName: string) => {
      if (!consent || !StayOnBlocker) return Promise.resolve(null);
      const known = icons.get(packageName);
      if (known) return known;
      const icon = StayOnBlocker.getAppIcon(packageName).catch(() => null);
      icons.set(packageName, icon);
      return icon;
    },
    [consent, icons],
  );

  const value = useMemo(
    () => ({
      packages, consent, enabled, setConsent,
      available: StayOnBlocker !== null,
      hasPermission,
      openSettings,
      listApps,
      loadIcon,
      toggle,
      startBlocking,
      stopBlocking,
    }),
    [packages, consent, enabled, setConsent, hasPermission, openSettings, listApps, loadIcon, toggle, startBlocking, stopBlocking],
  );

  return <BlockedAppsContext.Provider value={value}>{children}</BlockedAppsContext.Provider>;
}

export function useBlockedApps(): BlockedAppsContextValue {
  const context = useContext(BlockedAppsContext);
  if (context === null) {
    throw new Error('useBlockedApps precisa estar dentro de BlockedAppsProvider.');
  }
  return context;
}

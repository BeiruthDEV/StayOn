import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Icon } from '@/icons';
import { useBlockedApps } from '@/state';
import { colors } from '@/theme';

import { AppText } from './AppText';

type AppIconProps = {
  packageName: string;
  /** Nome do aplicativo, cuja inicial segura o lugar enquanto o ícone não chega. */
  label?: string;
  size?: number;
};

/** Ícone real de um aplicativo instalado no aparelho. */
export function AppIcon({ packageName, label, size = 38 }: AppIconProps) {
  const { loadIcon } = useBlockedApps();
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadIcon(packageName).then((icon) => {
      if (active) setUri(icon);
    });
    return () => {
      active = false;
    };
  }, [loadIcon, packageName]);

  const shape = { width: size, height: size, borderRadius: size * 0.27 };
  if (uri) return <Image source={{ uri }} style={shape} accessible={false} />;

  return (
    <View style={[styles.placeholder, shape]}>
      {label ? (
        <AppText variant="bodyStrong" color="textMuted">
          {label.charAt(0).toUpperCase()}
        </AppText>
      ) : (
        <Icon name="phone" size={size * 0.5} strokeWidth={1.6} color={colors.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tray,
  },
});

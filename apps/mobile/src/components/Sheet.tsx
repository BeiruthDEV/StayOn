import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme';

import { Ambient } from './Ambient';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type SheetProps = {
  visible: boolean;
  title: string;
  /** Informação curta ao lado do título, ex.: "2 de 6". */
  detail?: string | undefined;
  onClose: () => void;
  /** Ações fixas no rodapé, fora da área rolável. */
  footer?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Painel que sobe pela base da tela, usado nos formulários de criação e edição.
 * Fecha ao tocar no fundo escurecido ou no X.
 */
export function Sheet({ visible, title, detail, onClose, footer, children }: SheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.panelWrapper}
        >
          <View style={[styles.panel, { paddingBottom: insets.bottom + spacing.section }]}>
            {/* A mesma luz e o mesmo véu dos cartões, sobre um fundo que cobre a tela. */}
            <Ambient strength={0.9} />
            <View style={styles.veil} pointerEvents="none" />

            <View style={styles.grabber} />

            <View style={styles.header}>
              <View style={styles.titleRow}>
                <AppText variant="title">{title}</AppText>
                {detail === undefined ? null : (
                  <AppText variant="supporting" color="textMuted">
                    {detail}
                  </AppText>
                )}
              </View>
              <IconButton name="close" variant="soft" size={18} onPress={onClose} accessibilityLabel="Fechar" />
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.body}
            >
              {children}
            </ScrollView>

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  panelWrapper: {
    // O limite de altura fica aqui, e não no painel: este é filho direto de
    // `root`, que tem flex 1 e portanto altura definida. Uma porcentagem
    // contra um pai auto-dimensionado não resolve e o painel colapsa.
    maxHeight: '90%',
    justifyContent: 'flex-end',
  },
  panel: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xl,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    overflow: 'hidden',
    // Sem encolher, um formulário longo empurra o título para fora da tela.
    flexShrink: 1,
    backgroundColor: colors.background,
  },
  veil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.surface,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.section,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.lg,
    flexShrink: 1,
  },
  body: {
    // Precisa poder encolher: dentro do maxHeight do painel, um ScrollView que
    // não encolhe estoura o limite e o conteúdo é cortado em vez de rolar.
    flexShrink: 1,
  },
  footer: {
    gap: spacing.lg,
    marginTop: spacing.section,
  },
});

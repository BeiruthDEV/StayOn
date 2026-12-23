import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText, ListRow, SectionCard, Sheet } from '@/components';
import { Icon } from '@/icons';
import { colors, spacing } from '@/theme';

import { licenses, privacy, terms, type LegalDocument } from './legalText';

const DOCUMENTS = [privacy(Platform.OS === 'web'), terms, licenses];

/** Privacidade, termos e licenças, cada um numa folha própria. */
export function LegalSection() {
  const [open, setOpen] = useState<LegalDocument | null>(null);
  // Guarda o último texto para a folha não esvaziar enquanto fecha.
  const [shown, setShown] = useState<LegalDocument>(terms);

  return (
    <>
      <AppText variant="caption" color="textDim" style={styles.label}>
        Legal
      </AppText>
      <SectionCard rows>
        {DOCUMENTS.map((document) => (
          <ListRow
            key={document.title}
            title={document.title}
            onPress={() => {
              setShown(document);
              setOpen(document);
            }}
            trailing={<Icon name="chevronRight" size={16} strokeWidth={1.8} color={colors.textDim} />}
          />
        ))}
      </SectionCard>

      <Sheet visible={open !== null} title={shown.title} onClose={() => setOpen(null)}>
        {shown.updated ? (
          <AppText variant="caption" color="textDim">
            Atualizado em {shown.updated}
          </AppText>
        ) : null}
        {shown.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <AppText variant="bodyStrong" accessibilityRole="header">
              {section.heading}
            </AppText>
            <AppText variant="supporting" color="textMuted">
              {section.body}
            </AppText>
          </View>
        ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  section: {
    marginTop: spacing.screen,
    gap: spacing.sm,
  },
});

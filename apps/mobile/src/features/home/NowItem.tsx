import { StyleSheet, View } from 'react-native';

import { AppText, Button, HeroTitle } from '@/components';
import type { DayItem } from '@/domain/dayFlow';
import { Icon } from '@/icons';
import { colors, spacing } from '@/theme';

type NowItemProps = {
  item: DayItem;
  onComplete: () => void;
  onFocus: () => void;
};

/**
 * O que fazer agora. Prioridade e hábito pedem para concluir; um bloco da
 * agenda é tempo reservado, então nele a ação principal é focar.
 */
export function NowItem({ item, onComplete, onFocus }: NowItemProps) {
  const block = item.kind === 'block';
  const complete = (
    <Button
      key="complete"
      label="Concluir"
      variant={block ? 'secondary' : 'primary'}
      onPress={onComplete}
      leading={<Icon name="check" size={19} strokeWidth={2.2} color={colors.text} />}
    />
  );
  const focus = (
    <Button
      key="focus"
      label="Focar"
      variant={block ? 'primary' : 'secondary'}
      onPress={onFocus}
      leading={<Icon name="stopwatch" size={19} strokeWidth={1.7} color={colors.text} />}
    />
  );

  return (
    <View>
      <HeroTitle>{item.title}</HeroTitle>
      <AppText color="textMuted" style={styles.detail}>
        {item.detail}
      </AppText>
      <View style={styles.actions}>
        {block ? [focus, complete] : complete}
        {item.kind === 'task' ? focus : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  detail: {
    marginTop: spacing.lg,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    marginTop: spacing.screen,
  },
});

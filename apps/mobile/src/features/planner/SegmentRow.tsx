import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { spacing } from '@/theme';

type SegmentRowProps = {
  /** Hora à esquerda. */
  time: string;
  /** A hora é a de agora. */
  now?: boolean;
  /** Distância do topo até a hora, em px. */
  offset?: number;
  children: React.ReactNode;
};

/** Trecho do dia com a hora ao lado. */
export function SegmentRow({ time, now = false, offset = 4, children }: SegmentRowProps) {
  return (
    <View style={styles.row}>
      <View style={[styles.time, { paddingTop: offset }]} aria-hidden>
        <AppText variant={now ? 'captionStrong' : 'caption'} color={now ? 'accent' : 'textDim'}>
          {time}
        </AppText>
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  time: {
    width: 52,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
});

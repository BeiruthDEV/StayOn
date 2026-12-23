import { Screen, ScreenHeader } from '@/components';
import { longDateLabel } from '@/domain/clock';
import { useClock } from '@/hooks/useClock';
import { spacing } from '@/theme';

import { RoutineView } from './RoutineView';

/** Aba Rotina: a semana fixa, marcada de novo a cada dia. */
export function RoutineScreen() {
  const { today } = useClock();

  return (
    <Screen bottomInset={spacing.section}>
      <ScreenHeader title="Rotina" subtitle={longDateLabel(today)} />
      <RoutineView />
    </Screen>
  );
}

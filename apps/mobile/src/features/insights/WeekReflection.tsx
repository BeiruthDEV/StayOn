import { useState } from 'react';

import { AppText, ListRow, SectionCard, Sheet } from '@/components';
import { emptyReflection, type Reflection } from '@/domain/weeklyReview';
import { Icon } from '@/icons';
import { storageKeys, usePersistentState } from '@/storage';
import { colors } from '@/theme';

import { ReflectionField } from './ReflectionField';

/** A reflexão da semana, guardada com a segunda-feira como chave. */
export function WeekReflection({ week }: { week: string }) {
  const [open, setOpen] = useState(false);
  const { value: reflections, setValue } = usePersistentState<Record<string, Reflection>>(
    storageKeys.reflections,
    {},
  );
  const reflection = reflections[week] ?? emptyReflection;
  const written = reflection.worked.trim() !== '' || reflection.toChange.trim() !== '';

  const update = (patch: Partial<Reflection>) =>
    setValue((current) => ({
      ...current,
      [week]: { ...(current[week] ?? emptyReflection), ...patch },
    }));

  return (
    <>
      <SectionCard rows>
        <ListRow
          title="Como foi sua semana?"
          subtitle={written ? 'Ver o que você anotou' : 'Anote o que deu certo'}
          onPress={() => setOpen(true)}
          trailing={<Icon name="chevronRight" size={18} strokeWidth={1.6} color={colors.textDim} />}
        />
      </SectionCard>

      <Sheet visible={open} title="Sua semana" onClose={() => setOpen(false)}>
        <ReflectionField
          key={`worked-${week}`}
          label="O que funcionou?"
          placeholder="Anote as estratégias que deram certo…"
          value={reflection.worked}
          onSave={(worked) => update({ worked })}
        />
        <ReflectionField
          key={`toChange-${week}`}
          label="O que mudar?"
          placeholder="Aponte os pontos de melhoria…"
          value={reflection.toChange}
          onSave={(toChange) => update({ toChange })}
        />
        <AppText variant="caption" color="textDim">
          A reflexão é salva sozinha, por semana.
        </AppText>
      </Sheet>
    </>
  );
}

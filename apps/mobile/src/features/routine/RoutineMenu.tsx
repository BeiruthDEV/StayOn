import { ListRow, SectionCard, Sheet } from '@/components';
import { Icon } from '@/icons';
import { colors } from '@/theme';

type RoutineMenuProps = {
  visible: boolean;
  /** Nome do dia aberto. Ausente quando não há o que copiar dele. */
  copyFrom: string | undefined;
  onCopy: () => void;
  onImport: () => void;
  onClose: () => void;
};

/** O que se faz de vez em quando: copiar um dia e importar uma rotina. */
export function RoutineMenu({ visible, copyFrom, onCopy, onImport, onClose }: RoutineMenuProps) {
  const chevron = <Icon name="chevronRight" size={16} strokeWidth={1.8} color={colors.textDim} />;

  return (
    <Sheet visible={visible} title="Opções da rotina" onClose={onClose}>
      <SectionCard rows>
        {copyFrom === undefined ? null : (
          <ListRow
            title={`Copiar ${copyFrom.toLowerCase()}`}
            subtitle="Repete os blocos deste dia em outros"
            onPress={onCopy}
            leading={<Icon name="calendar" size={20} strokeWidth={1.6} color={colors.textMuted} />}
            trailing={chevron}
          />
        )}
        <ListRow
          title="Importar de arquivo ou texto"
          subtitle="Traga uma rotina pronta em PDF ou texto"
          onPress={onImport}
          leading={<Icon name="book" size={20} strokeWidth={1.6} color={colors.textMuted} />}
          trailing={chevron}
        />
      </SectionCard>
    </Sheet>
  );
}

import { useEffect, useState } from 'react';

import { AppText, Button, ListRow, NameField, SectionCard, Sheet } from '@/components';
import { sameTitle } from '@/domain/dayPlan';
import { isHappening } from '@/domain/focusSession';
import { effectiveStatus, type TimeBlock } from '@/domain/timeBlock';
import { useBlocks, useTasks } from '@/state';

/** No que a sessão foca: um bloco da agenda, um texto livre ou nada. */
export type Subject =
  | { kind: 'block'; id: string }
  | { kind: 'text'; title: string }
  | { kind: 'free' };

type SubjectSheetProps = {
  visible: boolean;
  /** Hora atual, HH:MM. */
  time: string;
  /** O que está escolhido agora. */
  current: Subject;
  onChoose: (subject: Subject) => void;
  onClose: () => void;
};

/** Escolha do foco: o que já está no dia, a um toque, ou qualquer outra coisa escrita. */
export function SubjectSheet({ visible, time, current, onChoose, onClose }: SubjectSheetProps) {
  const { blocks } = useBlocks();
  const { tasks } = useTasks();
  const [text, setText] = useState('');

  useEffect(() => {
    if (visible) setText('');
  }, [visible]);

  const ahead = blocks.filter((block) => effectiveStatus(block, time) === 'upcoming');
  const now = ahead.filter((block) => isHappening(block, time));
  const later = ahead.filter((block) => !isHappening(block, time));
  // Uma prioridade que já tem horário aparece uma vez só, como bloco.
  const priorities = tasks.filter(
    (task) =>
      !task.done &&
      !ahead.some((block) => block.taskId === task.id || sameTitle(block.title, task.title)),
  );
  const nothing = ahead.length === 0 && priorities.length === 0;

  const choose = (subject: Subject) => {
    onChoose(subject);
    onClose();
  };
  const typed = text.trim();
  const useTyped = () => {
    if (typed !== '') choose({ kind: 'text', title: typed });
  };

  const blockRow = (block: TimeBlock, detail: string) => (
    <ListRow
      key={block.id}
      title={block.title}
      onPress={() => choose({ kind: 'block', id: block.id })}
      trailing={
        <AppText
          variant="caption"
          color={current.kind === 'block' && current.id === block.id ? 'accent' : 'textDim'}
        >
          {detail}
        </AppText>
      }
    />
  );

  return (
    <Sheet
      visible={visible}
      title="No que focar?"
      onClose={onClose}
      footer={
        typed !== '' ? (
          <Button label="Usar este nome" onPress={useTyped} />
        ) : current.kind === 'free' ? undefined : (
          <Button label="Focar sem escolher" variant="secondary" onPress={() => choose({ kind: 'free' })} />
        )
      }
    >
      <NameField
        label={nothing ? 'Escreva aqui' : 'Escreva ou escolha'}
        value={text}
        onChangeText={setText}
        onSubmit={useTyped}
      />
      {now.length > 0 ? (
        <SectionCard title="Agora" rows>
          {now.map((block) => blockRow(block, `até ${block.end}`))}
        </SectionCard>
      ) : null}
      {priorities.length > 0 ? (
        <SectionCard title="Prioridades" rows>
          {priorities.map((task) => (
            <ListRow
              key={task.id}
              title={task.title}
              onPress={() => choose({ kind: 'text', title: task.title })}
            />
          ))}
        </SectionCard>
      ) : null}
      {later.length > 0 ? (
        <SectionCard title="Mais tarde" rows>
          {later.map((block) => blockRow(block, `às ${block.start}`))}
        </SectionCard>
      ) : null}
    </Sheet>
  );
}

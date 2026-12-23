import { createContext, useCallback, useContext, useMemo } from 'react';

import {
  addBlock,
  createBlock,
  editBlock,
  removeBlock,
  rescheduleBlock,
  setBlockStatus,
  sortByStart,
  type TimeBlock,
} from '@/domain/timeBlock';
import type { IconName } from '@/icons';
import { useClock } from '@/hooks/useClock';
import { storageKeys, usePersistentState } from '@/storage';

import { useTasks } from './TasksProvider';

type BlocksContextValue = {
  blocks: readonly TimeBlock[];
  history: readonly TimeBlock[];
  /** Move um bloco para outro horário preservando a duração. */
  reschedule: (id: string, newStart: string) => void;
  /** Devolve um bloco ao estado anterior (ação de desfazer). */
  restoreBlock: (block: TimeBlock) => void;
  /** Cria um bloco, ligado ou não a uma prioridade, e devolve o que foi criado. */
  add: (
    title: string,
    start: string,
    end: string,
    tag: string,
    icon: IconName,
    taskId?: string,
  ) => TimeBlock;
  edit: (id: string, title: string, start: string, end: string, tag: string) => void;
  remove: (id: string) => void;
  /** Recoloca um bloco removido na agenda (ação de desfazer). */
  restoreRemoved: (block: TimeBlock) => void;
  /** Conclui o bloco e a prioridade encaixada nele. Devolve a função que desfaz. */
  complete: (id: string) => () => void;
};

const BlocksContext = createContext<BlocksContextValue | null>(null);

/** A agenda começa vazia: só entra o que a pessoa planejar. */
const NO_BLOCKS: readonly TimeBlock[] = [];

export function BlocksProvider({ children }: { children: React.ReactNode }) {
  const { value: history, setValue } = usePersistentState<readonly TimeBlock[]>(
    storageKeys.blocks,
    NO_BLOCKS,
  );

  const { tasks, restoreTask } = useTasks();
  const { today } = useClock();
  const blocks = useMemo(() => history.filter((block) => block.date === today), [history, today]);

  const reschedule = useCallback(
    (id: string, newStart: string) =>
      setValue((current) => rescheduleBlock(current, id, newStart)),
    [setValue],
  );

  const restoreBlock = useCallback(
    (block: TimeBlock) =>
      setValue((current) =>
        sortByStart(current.map((item) => (item.id === block.id ? block : item))),
      ),
    [setValue],
  );

  const add = useCallback(
    (title: string, start: string, end: string, tag: string, icon: IconName, taskId?: string) => {
      const block = createBlock(title, start, end, tag, icon, taskId);
      setValue((current) => addBlock(current, block));
      return block;
    },
    [setValue],
  );

  const edit = useCallback(
    (id: string, title: string, start: string, end: string, tag: string) =>
      setValue((current) => editBlock(current, id, title, start, end, tag)),
    [setValue],
  );

  const remove = useCallback(
    (id: string) => setValue((current) => removeBlock(current, id)),
    [setValue],
  );

  const restoreRemoved = useCallback(
    (block: TimeBlock) => setValue((current) => addBlock(current, block)),
    [setValue],
  );

  const complete = useCallback(
    (id: string) => {
      const block = history.find((item) => item.id === id);
      // Uma prioridade já concluída por conta própria não volta ao desfazer.
      const task = tasks.find((item) => item.id === block?.taskId && !item.done);

      setValue((current) => setBlockStatus(current, id, 'done'));
      if (task) restoreTask(task.id, true);

      return () => {
        if (block) setValue((current) => setBlockStatus(current, id, block.status));
        if (task) restoreTask(task.id, false);
      };
    },
    [history, tasks, setValue, restoreTask],
  );

  const value = useMemo(
    () => ({
      blocks,
      history,
      reschedule,
      restoreBlock,
      add,
      edit,
      remove,
      restoreRemoved,
      complete,
    }),
    [blocks, history, reschedule, restoreBlock, add, edit, remove, restoreRemoved, complete],
  );

  return <BlocksContext.Provider value={value}>{children}</BlocksContext.Provider>;
}

export function useBlocks(): BlocksContextValue {
  const context = useContext(BlocksContext);
  if (context === null) {
    throw new Error('useBlocks precisa estar dentro de BlocksProvider.');
  }
  return context;
}

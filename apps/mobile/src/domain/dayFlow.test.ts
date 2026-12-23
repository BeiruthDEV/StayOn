import assert from 'node:assert/strict';
import { it } from 'node:test';

import { buildDayFlow } from './dayFlow';
import { createHabit, togglePaused } from './habit';
import type { TimeBlock } from './timeBlock';

const task = (id: string, done = false) => ({ id, title: id, tag: '', done });
const block = (id: string, start: string, end: string, status: TimeBlock['status'] = 'upcoming') =>
  ({ id, title: id, start, end, tag: '', icon: 'clock', status, date: '2026-12-23' }) as TimeBlock;
const habit = { ...createHabit('Ler', '20 min'), id: 'h' };
const keys = (items: { key: string }[]) => items.map((item) => item.key);

it('ordena prioridades, blocos de mais tarde e hábitos', () => {
  const flow = buildDayFlow({
    tasks: [task('a'), task('b')], habits: [habit], blocks: [block('x', '20:00', '21:00')], time: '14:00',
  });
  assert.equal(flow.now?.key, 'task:a');
  assert.deepEqual(keys(flow.next), ['task:b', 'block:x', 'habit:h']);
  assert.equal(flow.now?.detail, 'Prioridade');
});

it('passa na frente o bloco cujo horário chegou e deixa o perdido de fora', () => {
  const blocks = [block('x', '20:00', '21:00'), block('velho', '08:00', '09:00')];
  assert.equal(buildDayFlow({ tasks: [task('a')], habits: [], blocks, time: '20:00' }).now?.key, 'block:x');
  assert.equal(buildDayFlow({ tasks: [], habits: [], blocks, time: '21:00' }).now, undefined);
});

it('respeita a escolha da pessoa enquanto o item estiver aberto', () => {
  const input = { habits: [], blocks: [], time: '14:00', picked: 'task:b' };
  const flow = buildDayFlow({ ...input, tasks: [task('a'), task('b')] });
  assert.equal(flow.now?.key, 'task:b');
  assert.deepEqual(keys(flow.next), ['task:a']);
  assert.equal(buildDayFlow({ ...input, tasks: [task('a'), task('b', true)] }).now?.key, 'task:a');
});

it('põe o que acabou de ser concluído por último e ignora hábito pausado', () => {
  const flow = buildDayFlow({
    tasks: [task('a', true), task('b', true), task('c', true)],
    habits: togglePaused([habit], 'h'), blocks: [], time: '14:00', finished: ['task:c', 'task:a'],
  });
  assert.deepEqual(keys(flow.done), ['task:b', 'task:c', 'task:a']);
  assert.equal(flow.now, undefined);
});

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { buildMonthGrid, monthOf, shiftMonth } from './calendar';
import { createHabit, habitOn, setHabitDone, togglePaused } from './habit';
import { tasksOn } from './task';
import { createBlock, nextBlock, durationOf, rescheduleBlock } from './timeBlock';
import { buildWeeklyReview } from './weeklyReview';

it('inclui cada dia uma vez, mesmo em fevereiro bissexto e em meses de seis linhas', () => {
  for (const year of [2026, 2027, 2028]) {
    for (let month = 0; month < 12; month++) {
      const days = buildMonthGrid(year, month).flat().filter((d) => d.inMonth);
      const count = new Date(year, month + 1, 0).getDate();
      assert.deepEqual(days.map((d) => d.day), Array.from({ length: count }, (_, i) => i + 1));
    }
  }
});

it('troca de mês virando o ano nos dois sentidos', () => {
  assert.deepEqual(monthOf('2026-12-23'), { year: 2026, month: 11 });
  assert.deepEqual(shiftMonth({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 });
});

it('muda de dia, mantém a sequência até uma falta e permite desfazer sem perder ontem', () => {
  const h = createHabit('Ler', '20 min');
  const first = setHabitDone([h], h.id, true, '2026-12-31');
  assert.equal(habitOn(first[0]!, '2027-01-01').done, false);
  const both = setHabitDone(first, h.id, true, '2027-01-01');
  assert.equal(habitOn(both[0]!, '2027-01-01').streak, 2);
  assert.equal(habitOn(both[0]!, '2027-01-03').streak, 0);
  const paused = togglePaused(both, h.id);
  assert.deepEqual(setHabitDone(paused, h.id, false, '2027-01-01'), paused);
  const undone = setHabitDone(both, h.id, false, '2027-01-01');
  assert.deepEqual(undone[0]?.completedDates, ['2026-12-31']);
});

it('mantém tarefas pendentes e separa dias de conclusão', () => {
  const old = { id: '1', title: 'Ler', tag: '', done: true, completedOn: '2026-12-23' };
  const open = { ...old, id: '2', done: false };
  assert.deepEqual(tasksOn([old, open], '2026-12-24'), [open]);
});

it('não sugere um bloco perdido e não permite remarcação com duração negativa', () => {
  const block = createBlock('Ler', '08:00', '10:00', '', 'clock');
  assert.equal(nextBlock([block], '11:00'), undefined);
  assert.equal(nextBlock([block], '09:00'), block);
  assert.deepEqual(rescheduleBlock([block], block.id, '23:00'), [block]);
  assert.equal(durationOf(rescheduleBlock([block], block.id, '11:00')[0]!), 120);
  assert.equal(buildWeeklyReview([], [block], ['2000-01-01']).blocksTotal, 0);
  assert.equal(buildWeeklyReview([], [block], [block.date]).blocksTotal, 1);
});

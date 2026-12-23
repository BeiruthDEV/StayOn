import assert from 'node:assert/strict';
import { it } from 'node:test';

import { buildDayPlan, clashes, waitingFor } from './dayPlan';
import type { RoutineItem } from './routine';
import type { TimeBlock } from './timeBlock';
import { clampTime, freeLabel, hourLabel } from './timeRange';

const today = '2026-12-23';
const block = (id: string, start: string, end: string, status: TimeBlock['status'] = 'upcoming'): TimeBlock => ({
  id, title: `Bloco ${id}`, start, end, status, date: today, tag: 'Estudos', icon: 'book',
});
const ler: RoutineItem = { id: 'r', title: 'Ler', weekday: 3, start: '19:00', end: '19:50', tag: 'Leitura' };
const plan = (blocks: TimeBlock[], time = '14:40', routine = [ler]) =>
  buildDayPlan({ blocks, routine, isRoutineDone: () => false, time, today });
const gaps = (p: ReturnType<typeof plan>) =>
  p.segments.flatMap((s) => (s.kind === 'gap' ? [`${s.gap.start}-${s.gap.end}`] : []));

const day = [block('a', '08:00', '10:00', 'done'), block('b', '10:30', '11:30'), block('c', '14:00', '16:00'), block('d', '21:00', '21:30')];

it('soma o tempo livre entre a agenda e a rotina até as 22h', () => {
  const p = plan(day);
  assert.deepEqual(gaps(p), ['16:00-19:00', '19:50-21:00', '21:30-22:00']);
  assert.equal(p.free, 280);
  assert.equal(p.until, '22:00');
  assert.deepEqual(p.before.map((e) => e.state), ['done', 'missed']);
});

it('estende o dia por um bloco tardio, ignora respiros e não conta sobreposição duas vezes', () => {
  assert.equal(plan([block('x', '22:00', '23:30')]).until, '23:30');
  assert.deepEqual(gaps(plan([block('x', '15:00', '17:00'), block('y', '16:00', '16:30'), block('z', '17:10', '19:00')], '14:52')), ['19:50-22:00']);
  assert.equal(plan([], '23:10', []).free, 0);
});

it('mostra uma vez o que está na agenda e na rotina', () => {
  const p = plan([{ ...block('x', '19:00', '20:00'), title: 'ler ' }]);
  assert.equal(p.segments.filter((s) => s.kind === 'entry').length, 1);
});

it('põe na fila o que ficou para trás e as prioridades sem horário', () => {
  const task = (id: string, title: string, done = false) => ({ id, title, tag: '', done });
  const p = plan(day);
  const queue = waitingFor(p, [task('1', 'Pagar conta'), task('2', 'bloco c'), task('3', 'Feita', true), task('4', 'Bloco b')]);
  assert.deepEqual(queue.map((w) => [w.title, w.minutes]), [['Bloco b', 60], ['Pagar conta', 60]]);
});

it('não repete na fila a prioridade cujo bloco mudou de nome', () => {
  const linked = { ...block('x', '16:00', '17:00'), taskId: '1' };
  assert.deepEqual(waitingFor(plan([linked]), [{ id: '1', title: 'Pagar conta', tag: '', done: false }]), []);
});

it('avisa de horário ocupado, mas não de vizinhos nem do próprio bloco', () => {
  const p = plan(day);
  assert.equal(clashes(p, '15:00', '17:00').length, 1);
  assert.equal(clashes(p, '15:00', '17:00', 'block:c').length, 0);
  assert.equal(clashes(p, '16:00', '19:00').length, 0);
});

it('escreve horários e durações', () => {
  assert.equal(freeLabel(280), '4h40 livres');
  assert.equal(freeLabel(70), '1h10 livre');
  assert.equal(freeLabel(30), '30 min livres');
  assert.equal(hourLabel('22:00'), '22h');
  assert.equal(clampTime(1500), '23:59');
});

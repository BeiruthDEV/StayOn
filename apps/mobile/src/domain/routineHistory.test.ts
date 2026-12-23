import assert from 'node:assert/strict';
import { it } from 'node:test';
import { daysLabel, suggestStart, importConflicts, pastWeeks, dayScore, planOn, type RoutineItem } from './routine';
import { validateStored, migrate } from '../storage/migrate';
import { storageKeys } from '../storage/keys';

const lesson: RoutineItem = { id: 'a', title: 'Estudar', weekday: 1, start: '18:00', end: '19:00', tag: 'Estudos' };
const later = { ...lesson, id: 'b', title: 'Revisar', start: '18:30', end: '20:00' };
it('preserva a semana concluída após editar ou excluir a rotina e não cobra os dias anteriores', () => {
  const plans = { '2026-12-14': [lesson], '2026-12-21': [later], '2026-12-22': [] };
  const log = { '2026-12-14': ['a'] };
  assert.deepEqual(pastWeeks(plans, log, '2026-12-23', 4)[0]?.score, { done: 1, total: 1 });
  assert.deepEqual(dayScore(plans, log, '2026-12-07'), { done: 0, total: 0 });
  assert.deepEqual(planOn(plans, '2026-12-23'), []);
  validateStored(storageKeys.routine, plans);
});
it('mantém o plano legado e recusa versões ilegíveis', () => {
  const old = [lesson];
  const plans = migrate(storageKeys.routine, old, '2026-12-23');
  validateStored(storageKeys.routine, plans);
  assert.deepEqual(plans, { '0001-01-01': old });
  assert.throws(() => validateStored(storageKeys.routine, { '2026-12-14': [{}] }));
});
it('detecta conflitos internos e com a agenda mantida, mas permite horários adjacentes', () => {
  assert.equal(importConflicts([lesson, later], []).length, 1);
  assert.equal(importConflicts([later], [lesson]).length, 1);
  assert.equal(importConflicts([lesson], [later]).length, 1);
  assert.equal(importConflicts([{ ...later, start: '19:00' }], [lesson]).length, 0);
  assert.equal(importConflicts([{ ...later, weekday: 2 }], [lesson]).length, 0);
});
it('sugere a primeira hora livre do dia e resume os dias escolhidos', () => {
  assert.equal(suggestStart([], 1, '14:40'), '15:00');
  assert.equal(suggestStart([lesson, later], 1, '17:10'), '20:00');
  assert.equal(suggestStart([lesson], 2, '17:10'), '18:00');
  assert.equal(suggestStart([], 1, '23:30'), '22:00');
  assert.equal(daysLabel([]), 'Escolher');
  assert.equal(daysLabel([3]), 'Quarta');
  assert.equal(daysLabel([5, 4, 3, 2, 1]), 'Seg a sex');
  assert.equal(daysLabel([5, 1]), 'Seg, Sex');
  assert.equal(daysLabel([0, 1, 2, 3, 4, 5, 6]), 'Todos os dias');
});

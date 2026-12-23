import assert from 'node:assert/strict';
import { it } from 'node:test';

import { isHappening, isValidDuration, minutesFor } from './focusSession';
import type { TimeBlock } from './timeBlock';

const block = (start: string, end: string, status: TimeBlock['status'] = 'upcoming'): TimeBlock => ({
  id: 'b', title: 'Relatório', start, end, status, date: '2026-12-23', tag: '', icon: 'book',
});

it('usa só o que falta de um bloco que já começou', () => {
  assert.equal(minutesFor(block('14:00', '16:00'), '14:40'), 80);
  assert.equal(minutesFor(block('14:00', '16:00'), '13:00'), 120);
  assert.equal(minutesFor(block('14:00', '16:00'), '17:00'), 120);
  assert.equal(minutesFor(block('08:00', '18:00'), '09:00'), 180);
});

it('só considera de agora um bloco aberto e dentro do horário', () => {
  assert.equal(isHappening(block('14:00', '16:00'), '14:00'), true);
  assert.equal(isHappening(block('14:00', '16:00'), '16:00'), false);
  assert.equal(isHappening(block('14:00', '16:00', 'done'), '15:00'), false);
});

it('aceita de 1 a 180 minutos inteiros', () => {
  assert.deepEqual([0, 1, 180, 181, 2.5, Number.NaN].map(isValidDuration), [false, true, true, false, false, false]);
});

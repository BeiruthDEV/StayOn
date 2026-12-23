import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { RoutineItem } from './routine';
import { hourRange, pieceBox, pieceState } from './weekWeave';

const item = (start: string, end: string): RoutineItem =>
  ({ id: start, weekday: 1, start, end, title: 'Ler', tag: '' });

it('cobre a semana em horas cheias e nunca desenha menos de oito horas', () => {
  assert.deepEqual(hourRange([item('06:30', '07:30'), item('21:00', '21:40')]), { from: 360, to: 1320 });
  assert.deepEqual(hourRange([item('12:00', '13:00')]), { from: 510, to: 990 });
  assert.deepEqual(hourRange([item('23:00', '23:59')]), { from: 960, to: 1440 });
  assert.deepEqual(hourRange([item('00:00', '01:00')]), { from: 0, to: 480 });
});

it('mantém todo bloco visível e dentro da coluna', () => {
  const range = { from: 360, to: 1440 };
  const last = pieceBox(item('23:50', '23:59'), range, 230);
  assert.equal(last.height, 9);
  assert.ok(last.top + last.height <= 230);
  assert.deepEqual(pieceBox(item('06:00', '15:00'), range, 216), { top: 0, height: 106 });
});

it('separa feito, agora, perdido e por vir', () => {
  const block = item('14:00', '16:00');
  const at = (date: string, time: string, done = false) => pieceState(block, done, date, '2026-12-23', time);
  assert.equal(at('2026-12-23', '13:59'), 'pending');
  assert.equal(at('2026-12-23', '14:00'), 'now');
  assert.equal(at('2026-12-23', '16:00'), 'missed');
  assert.equal(at('2026-12-22', '10:00'), 'missed');
  assert.equal(at('2026-12-24', '23:00'), 'pending');
  assert.equal(at('2026-12-22', '10:00', true), 'done');
});

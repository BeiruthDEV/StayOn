import assert from 'node:assert/strict';
import { it } from 'node:test';

import { dayName, daySentence, focusLabel } from './focusSummary';
import { createSession } from './session';

const week = ['2026-12-21', '2026-12-22', '2026-12-23'];
const s = (date: string, minutes: number) => createSession(date, 'Ler', minutes * 60, 'completed');
const today = '2026-12-23';

it('escreve o tempo sem transformar segundos em zero', () => {
  assert.deepEqual([0, 13, 2700, 6300].map(focusLabel), ['0 min', 'menos de 1 min', '45 min', '1h45']);
});

it('nomeia o dia escolhido', () => {
  assert.equal(dayName(today, today), 'de foco hoje');
  assert.equal(dayName('2026-12-21', today), 'na segunda');
  assert.equal(dayName('2026-12-27', today), 'no domingo');
});

it('compara hoje com ontem e aponta o melhor dia', () => {
  const all = [s('2026-12-21', 130), s('2026-12-22', 65), s(today, 105)];
  assert.equal(daySentence(all, week, today, today), '40 min a mais que ontem');
  assert.equal(daySentence(all, week, '2026-12-21', today), 'Seu melhor dia da semana');
  assert.equal(daySentence(all, week, '2026-12-22', today), '1 sessão');
  assert.equal(daySentence([s(today, 10)], week, today, today), '1 sessão');
  assert.equal(daySentence([], week, today, today), 'Uma sessão curta já mantém o ritmo.');
});

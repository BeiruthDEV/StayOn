import assert from 'node:assert/strict';
import { it } from 'node:test';

import { addEvent, createEvent, editEvent } from './event';

const today = '2026-12-23';

it('reagenda um compromisso sem perder o id e reordena a lista', () => {
  const prova = createEvent('Prova', '2026-12-24', 'study', 'Sala B', today);
  const aluguel = createEvent('Aluguel', '2026-12-28', 'payment', '', today);
  const events = addEvent(addEvent([], prova), aluguel);

  const moved = editEvent(events, prova.id, ' Prova final ', '2027-01-05', 'personal', '', today);

  assert.deepEqual(moved.map((event) => event.title), ['Aluguel', 'Prova final']);
  assert.deepEqual(moved[1], {
    id: prova.id,
    title: 'Prova final',
    date: '2027-01-05',
    dateLabel: '5 de jan',
    countdown: 'em 13 dias',
    category: 'personal',
    icon: 'heart',
  });
  assert.equal(moved[0], aluguel);
});

it('ignora a edição de um compromisso que já foi removido', () => {
  const prova = createEvent('Prova', '2026-12-24', 'study', '', today);
  assert.deepEqual(editEvent([prova], 'outro', 'X', today, 'study', '', today), [prova]);
});

import assert from 'node:assert/strict';
import { it } from 'node:test';

import { heroSize } from './heroSize';

it('diminui o título conforme ele cresce e respeita telas estreitas', () => {
  assert.equal(heroSize('Entregar relatório', 335), 56);
  assert.ok(heroSize('Entregar o relatório final de estágio para a coordenação', 335) < 40);
  assert.equal(heroSize('x'.repeat(80), 335), 28);
  assert.ok(heroSize('Otorrinolaringologia', 280) < heroSize('Ler', 280));
});

it('respeita o tamanho máximo e as quebras que o texto já traz', () => {
  assert.equal(heroSize('Quarta', 335, 40), 40);
  assert.equal(heroSize('Monte uma vez.\nRepita sempre.', 335), 40);
  assert.equal(heroSize('Monte uma vez.\nRepita sempre.', 280), 34);
});

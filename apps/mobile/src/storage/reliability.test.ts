import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createWriteQueue } from './writeQueue';
import { migrate, validateStored } from './migrate';
import { storageKeys as keys } from './keys';

it('uma falha não deixa o encerramento ultrapassar a gravação do histórico', async () => {
  const order: string[] = [];
  let failed = false;
  const queue = createWriteQueue(() => { failed = true; });
  queue.enqueue(async () => {
    if (!failed) throw new Error('disco cheio');
    order.push('histórico');
  });
  queue.enqueue(async () => { order.push('encerramento'); });
  await queue.flush();
  assert.deepEqual(order, []);
  assert.ok(failed);
  await queue.retry();
  assert.deepEqual(order, ['histórico', 'encerramento']);
});

it('exclusão aguarda escrita em curso e cancela as posteriores', async () => {
  const order: string[] = [];
  const queue = createWriteQueue(() => assert.fail());
  queue.enqueue(async () => { await Promise.resolve(); order.push('em curso'); });
  queue.enqueue(async () => { order.push('pendente'); });
  await Promise.resolve();
  await queue.stop();
  queue.enqueue(async () => { order.push('depois'); });
  assert.deepEqual(order, ['em curso']);
});

it('recusa formato inválido e atribui IDs e datas antigas apenas uma vez', () => {
  assert.throws(() => validateStored(keys.tasks, { tasks: [] }));
  assert.throws(() => validateStored(keys.focusSession, { status: 'running' }));
  const blocks = migrate(keys.blocks, [{ id: 'bloco' }], '2026-12-23');
  assert.deepEqual(blocks, [{ id: 'bloco', date: '2026-12-23' }]);
  assert.equal(migrate(keys.blocks, blocks, '2026-12-24'), blocks);
  const old = [{ id: 's', label: 'Ler', date: '2026-01-05', minutes: 25, outcome: 'completed' }];
  assert.doesNotThrow(() => validateStored(keys.sessions, old));
  assert.deepEqual(migrate(keys.sessions, old, '2026-12-23'), [
    { id: 's', label: 'Ler', date: '2026-01-05', seconds: 1500, outcome: 'completed' },
  ]);
  const session = migrate(keys.focusSession, { status: 'running' }, '2026-12-23');
  assert.equal(migrate(keys.focusSession, session, '2026-12-24'), session);
});

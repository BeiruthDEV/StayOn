import { it } from 'node:test';
import assert from 'node:assert/strict';
import { sessionResult, appendOnce, remainingOf, type SessionState } from './activeSession';

const end = new Date(2026, 11, 23, 23, 55).getTime();
const active: SessionState = { status: 'running', id: 's', endsAt: end, total: 60, label: 'Ler', pauses: 0 };

it('zero segundos não gera conclusão e sair cedo é interrupção', () => {
  assert.equal(sessionResult(active, end - 60000), undefined);
  assert.equal(sessionResult(active, end - 30000)?.outcome, 'abandoned');
  assert.equal(remainingOf(active, end - 1), 1);
  assert.equal(sessionResult({ ...active, status: 'paused', remaining: 42 }, end + 10000)?.seconds, 18);
});

it('reabrir após meia-noite registra o dia de término e não duplica depois de reiniciar', () => {
  const result = sessionResult(active, end + 86400000)!;
  assert.equal(result.date, '2026-12-23');
  assert.equal(result.seconds, 60);
  assert.equal(result.outcome, 'completed');
  const history = appendOnce([], result);
  assert.equal(appendOnce(history, result), history);
  assert.equal(sessionResult({ status: 'idle' }, end), undefined);
});

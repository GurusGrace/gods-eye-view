import test from 'node:test';
import assert from 'node:assert/strict';
import { createLaunchGate } from './launchGate.js';

test('the application does not start before entry and duplicate clicks share startup', async () => {
  let starts = 0;
  let finish;
  const gate = createLaunchGate(() => {
    starts += 1;
    return new Promise((resolve) => { finish = resolve; });
  });

  assert.equal(gate.state, 'idle');
  assert.equal(starts, 0);
  const first = gate.start();
  const second = gate.start();
  assert.equal(first, second);
  await Promise.resolve();
  assert.equal(starts, 1);
  assert.equal(gate.state, 'starting');
  finish('ready');
  assert.equal(await first, 'ready');
  assert.equal(gate.state, 'ready');
});

test('startup failure is retained for the page-lifetime gate', async () => {
  const failure = new Error('startup failed');
  let starts = 0;
  const gate = createLaunchGate(() => {
    starts += 1;
    throw failure;
  });

  await assert.rejects(gate.start(), failure);
  assert.equal(gate.state, 'failed');
  await assert.rejects(gate.start(), failure);
  assert.equal(starts, 1);
});

test('launch callback is required', () => {
  assert.throws(() => createLaunchGate(null), /launch callback/);
});

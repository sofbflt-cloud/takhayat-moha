import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForRuntime } from '../../game/features/runtime-readiness.mjs';

test('reports a main-engine constructor failure instead of timing out', async () => {
  const failure = { source: 'game engine', message: 'Error creating WebGL context', stack: 'renderer stack' };
  let elapsed = 0;

  await assert.rejects(
    waitForRuntime({
      getApi: () => null,
      getStartupError: () => failure,
      timeoutMs: 5000,
      now: () => elapsed,
      delay: async (ms) => { elapsed += ms; }
    }),
    /فشل إنشاء محرك نطيرو \\[game engine\\]: Error creating WebGL context/
  );

  assert.equal(elapsed, 0);
});

test('starts extensions while the engine continues loading scene and vehicle assets', async () => {
  let finishInitialization;
  const ready = new Promise((resolve) => { finishInitialization = resolve; });
  const api = { game: { input: { read() {} }, step() {} }, ready };

  const result = await waitForRuntime({ getApi: () => api, timeoutMs: 1000 });
  assert.equal(result, api);

  let initialized = false;
  ready.then(() => { initialized = true; });
  assert.equal(initialized, false);

  finishInitialization();
  await ready;
  assert.equal(initialized, true);
});

test('reports a later engine initialization failure without blocking extensions', async () => {
  let rejectInitialization;
  const failure = new Error('Cairo font did not load');
  const ready = new Promise((_, reject) => { rejectInitialization = reject; });
  const api = { game: { input: { read() {} }, step() {} }, ready };
  const reported = [];

  const result = await waitForRuntime({
    getApi: () => api,
    onReadyError: (error) => reported.push(error)
  });

  rejectInitialization(failure);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(result, api);
  assert.deepEqual(reported, [failure]);
});

test('waits for the minimal API when the engine is published before input setup', async () => {
  let elapsed = 0;
  let reads = 0;
  const game = { step() {} };
  const api = { game, ready: new Promise(() => {}) };

  const result = await waitForRuntime({
    getApi: () => {
      reads += 1;
      if (reads === 3) game.input = { read() {} };
      return api;
    },
    timeoutMs: 10,
    pollMs: 1,
    now: () => elapsed,
    delay: async (ms) => { elapsed += ms; }
  });

  assert.equal(result, api);
  assert.equal(reads, 3);
});

test('supports older runtimes without a readiness promise', async () => {
  const api = { game: { input: { read() {} }, step() {} } };
  assert.equal(await waitForRuntime({ getApi: () => api }), api);
});

test('times out predictably when no usable engine API is published', async () => {
  let elapsed = 0;

  await assert.rejects(
    waitForRuntime({
      getApi: () => null,
      timeoutMs: 3,
      pollMs: 1,
      now: () => elapsed,
      delay: async (ms) => { elapsed += ms; }
    }),
    /\/لم تُنشأ واجهة محرك نطيرو/
  );
});

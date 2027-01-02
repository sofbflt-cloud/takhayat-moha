import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForRuntime } from '../../game/features/runtime-readiness.mjs';

test('awaits engine readiness before requiring the input API', async () => {
  const game = { step() {} };
  const api = {
    game,
    ready: Promise.resolve().then(() => {
      game.input = { read() {} };
    })
  };

  const result = await waitForRuntime({ getApi: () => api, timeoutMs: 1000 });
  assert.equal(result, api);
});

test('supports older runtimes without a readiness promise', async () => {
  let elapsed = 0;
  let reads = 0;
  const game = { step() {} };
  const api = { game };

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

test('does not hide a rejected engine initialization promise', async () => {
  const api = {
    game: { input: { read() {} }, step() {} },
    ready: Promise.reject(new Error('WebGL initialization failed'))
  };

  await assert.rejects(
    waitForRuntime({ getApi: () => api, timeoutMs: 1000 }),
    /WebGL initialization failed/
  );
});

test('reports an incomplete API after the engine says it is ready', async () => {
  const api = { game: { step() {} }, ready: Promise.resolve() };

  await assert.rejects(
    waitForRuntime({ getApi: () => api, timeoutMs: 1000 }),
    /واجهة التحكم غير متاحة/
  );
});

test('times out predictably when no engine API is published', async () => {
  let elapsed = 0;

  await assert.rejects(
    waitForRuntime({
      getApi: () => null,
      timeoutMs: 3,
      pollMs: 1,
      now: () => elapsed,
      delay: async (ms) => { elapsed += ms; }
    }),
    /انتهت مهلة انتظار محرك نطيرو/
  );
});

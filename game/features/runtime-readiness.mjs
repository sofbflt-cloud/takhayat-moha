const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function hasUsableGameApi(api) {
  const game = api?.game;
  return Boolean(
    game &&
    game.input &&
    typeof game.input.read === 'function' &&
    typeof game.step === 'function'
  );
}

function withTimeout(promise, timeoutMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('انتهت مهلة تهيئة محرك نطيرو')),
      Math.max(1, timeoutMs)
    );
  });

  return Promise.race([Promise.resolve(promise), timeout])
    .finally(() => clearTimeout(timer));
}

/**
 * Wait for the engine's own initialization contract first.
 *
 * The game publishes window.__tekhyat before its asynchronous init() finishes.
 * Input handlers can be attached during init(), so checking game.input before
 * awaiting api.ready creates a startup race and can time out on slower devices.
 */
export async function waitForRuntime({
  getApi = () => globalThis.window?.__tekhyat,
  timeoutMs = 90000,
  pollMs = 80,
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  delay = sleep
} = {}) {
  const started = now();

  while (now() - started < timeoutMs) {
    const api = getApi();

    if (api?.game) {
      const ready = api.ready;

      if (ready === false) {
        await delay(pollMs);
        continue;
      }

      if (ready && typeof ready.then === 'function') {
        const remaining = Math.max(1, timeoutMs - (now() - started));
        await withTimeout(ready, remaining);

        if (!hasUsableGameApi(api)) {
          throw new Error('اكتملت تهيئة محرك نطيرو لكن واجهة التحكم غير متاحة');
        }

        return api;
      }

      // Compatibility with older builds that expose the API but no ready promise.
      if (hasUsableGameApi(api)) return api;
    }

    const remaining = timeoutMs - (now() - started);
    if (remaining > 0) await delay(Math.min(pollMs, remaining));
  }

  throw new Error('انتهت مهلة انتظار محرك نطيرو');
}

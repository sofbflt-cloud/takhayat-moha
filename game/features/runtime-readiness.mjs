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

function observeEngineInitialization(api, onReadyError) {
  const ready = api?.ready;
  if (!ready || typeof ready.then !== 'function') return;

  // api.ready represents the complete 3D startup pipeline: fonts, world
  // generation, environment shaders and vehicle GLB loading. It can take a
  // long time on mobile. Extensions only need the core input/step API, so
  // monitor this promise without blocking the extension bootstrap.
  Promise.resolve(ready).catch((error) => {
    try {
      onReadyError(error, api);
    } catch (reportError) {
      console.error('[نطيرو] engine initialization error handler failed', reportError);
    }
  });
}

/**
 * Wait only for the stable engine API used by the extensions.
 * Full scene and vehicle asset loading continues independently through api.ready.
 */
export async function waitForRuntime({
  getApi = () => globalThis.window?.__tekhyat,
  timeoutMs = 15000,
  pollMs = 40,
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  delay = sleep,
  onReadyError = (error) => console.error(
    '[نطيرو] engine initialization failed after core controls became available',
    error
  )
} = {}) {
  const started = now();

  while (now() - started < timeoutMs) {
    const api = getApi();

    if (hasUsableGameApi(api)) {
      observeEngineInitialization(api, onReadyError);
      return api;
    }

    const remaining = timeoutMs - (now() - started);
    if (remaining > 0) await delay(Math.min(pollMs, remaining));
  }

  throw new Error('انتهت مهلة انتظار واجهة محرك نطيرو الأساسية');
}

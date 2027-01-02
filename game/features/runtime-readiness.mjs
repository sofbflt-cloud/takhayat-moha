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

function formatStartupError(failure) {
  if (!failure) return '';
  const source = failure.source ? ` [${failure.source}]` : '';
  const message = String(failure.message || failure).slice(0, 900);
  const stack = String(failure.stack || '').slice(0, 1400);
  return `فشل إنشاء محرك نطيرو${source}: ${message}${stack ? `\\n${stack}` : ''}`;
}

function observeEngineInitialization(api, onReadyError) {
  const ready = api?.ready;
  if (!ready || typeof ready.then !== 'function') return;

  // Full scene, shaders and vehicle GLBs keep loading in the background.
  Promise.resolve(ready).catch((error) => {
    try {
      onReadyError(error, api);
    } catch (reportError) {
      console.error('[نطيرو] engine initialization error handler failed', reportError);
    }
  });
}

/**
 * Wait for the real input/step API, but surface constructor and script errors
 * immediately instead of hiding them behind a generic timeout.
 */
export async function waitForRuntime({
  getApi = () => globalThis.window?.__tekhyat,
  getStartupError = () => globalThis.window?.__tekhyatEngineStartupError,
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

    const startupError = getStartupError();
    if (startupError) {
      throw new Error(formatStartupError(startupError));
    }

    const remaining = timeoutMs - (now() - started);
    if (remaining > 0) await delay(Math.min(pollMs, remaining));
  }

  const startupError = getStartupError();
  if (startupError) throw new Error(formatStartupError(startupError));

  throw new Error(
    'لم تُنشأ واجهة محرك نطيرو. تحقق من تحميل حزمة اللعبة ودعم WebGL 2؛ لم يظهر خطأ JavaScript محدد.'
  );
}

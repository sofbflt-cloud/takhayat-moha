import { SettingsStore, clamp } from './core.mjs';
import { Controls } from './controls.mjs';
import { TouchArrows } from './touch-arrows.mjs';
import { VehicleSystems } from './vehicle-systems.mjs';
import { RoadSystems } from './road-systems.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForRuntime(timeoutMs = 90000) {
  const started = performance.now();
  while (performance.now() - started < timeoutMs) {
    const api = window.__tekhyat;
    if (api?.game && api?.ready) {
      const remaining = Math.max(1, timeoutMs - (performance.now() - started));
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('انتهت مهلة تهيئة محرك نطيرو بعد تحميل موارد المركبات')), remaining);
        Promise.resolve(api.ready).then(
          (value) => { clearTimeout(timer); resolve(value); },
          (error) => { clearTimeout(timer); reject(error); }
        );
      });
      // Physics is created when a vehicle is spawned; it is not a startup prerequisite.
      if (api.game?.input && typeof api.game?.step === 'function') return api;
    }
    await sleep(80);
  }
  throw new Error('انتهت مهلة انتظار محرك نطيرو');
}

async function loadRoadDefaults(route) {
  try {
    const response = await fetch(new URL('./road-events.json', import.meta.url));
    if (!response.ok) return null;
    const parsed = await response.json();
    if (parsed?.version !== 1) return null;
    if (parsed.routes && typeof parsed.routes === 'object') return parsed.routes[route] || null;
    return parsed.route === route ? parsed : null;
  } catch (error) {
    console.warn('[نطيرو] no road defaults loaded', error);
    return null;
  }
}

async function boot() {
  const api = await waitForRuntime();
  const game = api.game;
  const settings = new SettingsStore();
  const notify = (message, duration = 2600) => {
    try { game.hud?.toast?.(String(message), duration); }
    catch (error) { console.warn('[نطيرو] toast failed', error); }
  };

  let vehicle;
  let road;
  const controls = new Controls(settings, game.input, (action, value, detail) => {
    if (action === 'ignition') vehicle?.toggleIgnition(game);
    else if (action === 'gearUp') vehicle?.requestShift(1);
    else if (action === 'gearDown') vehicle?.requestShift(-1);
    else if (action === 'cruise') vehicle?.toggleCruise(game);
    else if (action === 'wipers') vehicle?.cycleWipers();
    else if (action === 'remapWaiting') notify(`اضغط المفتاح الجديد لوظيفة ${value}`);
    else if (action === 'remapped') notify(`تم تعيين ${value} على ${detail || ''}`);
    else if (action === 'gamepadConnected') notify('تم اكتشاف وحدة تحكم / عجلة قيادة');
    else if (action === 'gamepadDisconnected') notify('تم فصل وحدة التحكم');
  });
  vehicle = new VehicleSystems(settings, controls, notify);
  const touchArrows = new TouchArrows(game.input);
  road = new RoadSystems(settings, notify);

  const route = String(game.mapId || 'n11');
  road.loadRoute(route);
  if (!localStorage.getItem(road._key(route))) {
    const defaults = await loadRoadDefaults(route);
    if (defaults) {
      road.config = { ...road.config, ...defaults, route };
      road._save();
    }
  }

  const originalRead = game.input.read;
  const originalStep = game.step;
  let frameDt = 1 / 60;
  let detached = false;

  game.input.read = function readWithExtensions() {
    const raw = controls.read();
    const vehicleInput = vehicle.processInput(raw, game, frameDt);
    return road.update(game, vehicleInput, frameDt);
  };

  game.step = function stepWithExtensions(dt, ...args) {
    frameDt = clamp(dt, 1 / 1000, 0.1);
    try {
      return originalStep.call(this, dt, ...args);
    } finally {
      vehicle.afterStep(game, frameDt);
    }
  };


  const extensionApi = {
    version: '1.0.0',
    settings,
    controls,
    vehicle,
    road,
    touchArrows,
    detach() {
      if (detached) return;
      detached = true;
      if (game.input.read !== originalRead) game.input.read = originalRead;
      if (game.step !== originalStep) game.step = originalStep;
      touchArrows.dispose();
      controls.dispose();
      delete api.extensions;
      window.removeEventListener('pagehide', onPageHide);
    }
  };
  const onPageHide = () => extensionApi.detach();
  window.addEventListener('pagehide', onPageHide, { once: true });
  api.extensions = extensionApi;
  window.__tekhyatFeatures = extensionApi;
  console.info('[نطيرو] extended systems ready', { route, state: game.state, car: game.spec?.id });
  notify('إعدادات التحكم متاحة من قائمة الإعدادات.', 3200);
}

boot().catch((error) => {
  console.error('[نطيرو] feature bootstrap failed', error);
  const message = document.createElement('div');
  message.textContent = `تعذر تحميل الإضافات: ${error.message}`;
  message.style.cssText = 'position:fixed;z-index:2147483647;bottom:12px;left:12px;max-width:80vw;padding:10px 14px;border-radius:10px;background:#6a2424;color:white;font:13px Arial,sans-serif';
  document.body.append(message);
  setTimeout(() => message.remove(), 10000);
});

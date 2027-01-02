import { SettingsStore, clamp } from './core.mjs';
import { Controls } from './controls.mjs';
import { TouchArrows } from './touch-arrows.mjs';
import { VehicleSystems } from './vehicle-systems.mjs';
import { RoadSystems } from './road-systems.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeSafeStorage() {
  return {
    getItem(key) {
      try { return window.localStorage?.getItem(key) ?? null; }
      catch (error) { console.warn('[نطيرو] storage read unavailable', error); return null; }
    },
    setItem(key, value) {
      try { window.localStorage?.setItem(key, value); return true; }
      catch (error) { console.warn('[نطيرو] storage write unavailable', error); return false; }
    },
    removeItem(key) {
      try { window.localStorage?.removeItem(key); return true; }
      catch (error) { console.warn('[نطيرو] storage removal unavailable', error); return false; }
    }
  };
}

async function waitForRuntime(timeoutMs = 45000) {
  const started = performance.now();
  let lastApi = null;
  while (performance.now() - started < timeoutMs) {
    const api = window.__tekhyat;
    if (api?.game && api?.ready) {
      lastApi = api;
      try {
        await api.ready;
      } catch (error) {
        const detail = error?.message || String(error);
        throw new Error('تعذّر تشغيل محرك اللعبة: ' + detail, { cause: error });
      }
      if (api.game?.input && api.game?.phys && typeof api.game?.step === 'function') return api;
    }
    await sleep(100);
  }
  const state = lastApi?.game?.state || 'غير متاح';
  throw new Error('انتهت مهلة تهيئة محرك اللعبة. حالة المحرك: ' + state);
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
    console.warn('[نطيرو] road defaults unavailable', error);
    return null;
  }
}

async function boot() {
  let phase = 'انتظار محرك اللعبة';
  const api = await waitForRuntime();
  const game = api.game;
  const storage = makeSafeStorage();
  const settings = new SettingsStore(storage);
  const notify = (message, duration = 2600) => {
    try { game.hud?.toast?.(String(message), duration); }
    catch (error) { console.warn('[نطيرو] toast failed', error); }
  };

  phase = 'تهيئة أدوات التحكم';
  let vehicle;
  let road;
  const controls = new Controls(settings, game.input, (action, value, detail) => {
    if (action === 'ignition') vehicle?.toggleIgnition(game);
    else if (action === 'gearUp') vehicle?.requestShift(1);
    else if (action === 'gearDown') vehicle?.requestShift(-1);
    else if (action === 'cruise') vehicle?.toggleCruise(game);
    else if (action === 'wipers') vehicle?.cycleWipers();
    else if (action === 'remapWaiting') notify('اضغط المفتاح الجديد لوظيفة ' + value);
    else if (action === 'remapped') notify('تم تعيين ' + value + ' على ' + (detail || ''));
    else if (action === 'gamepadConnected') notify('تم اكتشاف وحدة تحكم / عجلة قيادة');
    else if (action === 'gamepadDisconnected') notify('تم فصل وحدة التحكم');
  });
  vehicle = new VehicleSystems(settings, controls, notify);
  const touchArrows = new TouchArrows(game.input);
  road = new RoadSystems(settings, notify, storage);

  phase = 'تحميل إعدادات الطريق';
  const route = String(game.mapId || 'n11');
  road.loadRoute(route);
  if (!storage.getItem(road._key(route))) {
    const defaults = await loadRoadDefaults(route);
    if (defaults) {
      road.config = { ...road.config, ...defaults, route };
      road._save();
    }
  }

  phase = 'ربط التحكم بالمحرك';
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
    version: '1.0.1',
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
  const detail = error?.message || String(error);
  message.textContent = 'تعذّر تشغيل الإضافات (' + detail + '). اللعبة ستحاول العمل بالتحكم الأساسي.';
  message.style.cssText = 'position:fixed;z-index:2147483647;bottom:12px;left:12px;max-width:90vw;padding:10px 14px;border-radius:10px;background:#6a2424;color:white;font:13px Arial,sans-serif';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'إغلاق';
  close.style.cssText = 'margin-inline-start:10px;padding:5px 9px;color:white;border:1px solid #ffffff66;background:#0003';
  close.addEventListener('click', () => message.remove());
  message.append(close);
  document.body.append(message);
  setTimeout(() => message.remove(), 15000);
});

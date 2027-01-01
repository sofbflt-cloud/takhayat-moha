export const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));
export const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
export const edge = (pressed, previous) => Boolean(pressed) && !Boolean(previous);

export const DEFAULT_SETTINGS = Object.freeze({
  version: 1,
  ignition: 'RUNNING',
  manualTransmission: false,
  abs: true,
  tcs: true,
  esp: true,
  cruiseTarget: 90,
  speedLimit: 130,
  cruiseEnabled: false,
  wiperMode: 'AUTO',
  clutchKey: 'ShiftLeft',
  seat: { x: 0, y: 0, z: 0 },
  mirror: { yaw: 0, pitch: 0 },
  controls: {
    steerLeft: ['KeyA', 'ArrowLeft'],
    steerRight: ['KeyD', 'ArrowRight'],
    throttle: ['KeyW', 'ArrowUp'],
    brake: ['KeyS', 'ArrowDown'],
    handbrake: ['Space'],
    clutch: ['ShiftLeft'],
    gearUp: ['KeyE'],
    gearDown: ['KeyQ'],
    ignition: ['KeyI'],
    cruise: ['KeyG'],
    wipers: ['KeyJ'],
    camera: ['KeyC'], restart: ['KeyR'], pause: ['Escape'], map: ['KeyM', 'Semicolon'],
    mute: ['KeyU'], flash: ['KeyF'], hazard: ['KeyX'], radio: ['KeyN'], replay: ['KeyV'],
    clip: ['KeyB'], myhorn: ['KeyK'], one: ['Digit1', 'Numpad1'], two: ['Digit2', 'Numpad2'],
    enter: ['Enter'], photo: ['KeyP']
  },
  gamepad: { index: 0, steerAxis: 0, throttleButton: 7, brakeButton: 6, handbrakeButton: 0, clutchButton: 1, throttleAxis: -1, brakeAxis: -1, clutchAxis: -1, pedalInvert: false, deadzone: 0.08, invertSteer: false, actionButtons: { gearUp: 5, gearDown: 4, ignition: 9, cruise: 3, wipers: 2 } },
  hud: { panelX: null, panelY: null, panelHidden: false, opacity: 0.96, scale: 1, elements: {} }
});

export function mergeSettings(base, saved) {
  if (!saved || typeof saved !== 'object') return structuredClone(base);
  return {
    ...structuredClone(base),
    ...saved,
    seat: { ...base.seat, ...(saved.seat || {}) },
    mirror: { ...base.mirror, ...(saved.mirror || {}) },
    controls: { ...base.controls, ...(saved.controls || {}) },
    gamepad: { ...base.gamepad, ...(saved.gamepad || {}), actionButtons: { ...(base.gamepad.actionButtons || {}), ...(saved.gamepad?.actionButtons || {}) } },
    hud: { ...base.hud, ...(saved.hud || {}), elements: { ...(base.hud?.elements || {}), ...(saved.hud?.elements || {}) } }
  };
}

export class SettingsStore {
  constructor(storage = globalThis.localStorage, key = 'tekhyat.features.settings.v1') {
    this.storage = storage;
    this.key = key;
    this.value = this.load();
  }
  load() {
    try { return mergeSettings(DEFAULT_SETTINGS, JSON.parse(this.storage?.getItem(this.key) || 'null')); }
    catch { return structuredClone(DEFAULT_SETTINGS); }
  }
  save() {
    try { this.storage?.setItem(this.key, JSON.stringify(this.value)); return true; }
    catch (error) { console.warn('[TEKHYAT extensions] settings save failed', error); return false; }
  }
  set(path, value) {
    const parts = path.split('.');
    let target = this.value;
    for (const part of parts.slice(0, -1)) target = target[part] ??= {};
    target[parts.at(-1)] = value;
    this.save();
  }
}

export function downloadJson(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

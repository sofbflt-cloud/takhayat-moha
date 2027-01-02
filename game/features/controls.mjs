import { clamp } from './core.mjs';

const DEFAULT_KEYS = {
  steerLeft: ['KeyA', 'ArrowLeft'], steerRight: ['KeyD', 'ArrowRight'],
  throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], handbrake: ['Space'],
  clutch: ['ShiftLeft'], gearUp: ['KeyE'], gearDown: ['KeyQ'], ignition: ['KeyI'],
  cruise: ['KeyG'], wipers: ['KeyJ'],
  camera: ['KeyC'], restart: ['KeyR'], pause: ['Escape'], map: ['KeyM', 'Semicolon'],
  mute: ['KeyU'], flash: ['KeyF'], hazard: ['KeyX'], radio: ['KeyN'], replay: ['KeyV'],
  clip: ['KeyB'], myhorn: ['KeyK'], one: ['Digit1', 'Numpad1'], two: ['Digit2', 'Numpad2'],
  enter: ['Enter'], photo: ['KeyP']
};

const GAME_ACTIONS = ['camera','restart','pause','map','mute','flash','hazard','radio','replay','clip','myhorn','one','two','enter','photo'];

function buttonValue(button) {
  if (typeof button === 'number') return clamp(button, 0, 1);
  if (!button) return 0;
  return clamp(button.value ?? (button.pressed ? 1 : 0), 0, 1);
}

function axisValue(value, deadzone, invert = false) {
  let v = clamp(value, -1, 1);
  if (invert) v = -v;
  if (Math.abs(v) <= deadzone) return 0;
  return Math.sign(v) * ((Math.abs(v) - deadzone) / (1 - deadzone));
}

export class Controls {
  constructor(settings, input, onAction = () => {}) {
    this.settings = settings;
    this.input = input;
    this.onAction = onAction;
    this.down = new Set();
    this.previous = new Set();
    this.uiClutch = 0;
    this.uiGas = 0;
    this.uiBrake = 0;
    this.pendingRemap = null;
    this.lastPadId = '';
    this.connectedPad = null;
    this.lastHaptic = 0;
    this.previousPadActions = new Set();
    this._keyDown = (event) => {
      if (this.pendingRemap && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const action = this.pendingRemap;
        this.pendingRemap = null;
        this.settings.set(`controls.${action}`, [event.code]);
        this.onAction('remapped', action, event.code);
        return;
      }
      const mappings = this.settings.value.controls || DEFAULT_KEYS;
      const replacedOriginal = GAME_ACTIONS.some((action) => {
        const defaults = DEFAULT_KEYS[action] || [];
        const current = mappings[action] || defaults;
        return defaults.includes(event.code) && !current.includes(event.code);
      });
      if (replacedOriginal) event.stopImmediatePropagation();
      this.down.add(event.code);
      if (!event.repeat) {
        for (const [action, keys] of Object.entries(mappings)) {
          if (!Array.isArray(keys) || !keys.includes(event.code)) continue;
          if (['gearUp', 'gearDown', 'ignition', 'cruise', 'wipers'].includes(action)) this.onAction(action);
          else if (GAME_ACTIONS.includes(action) && !(DEFAULT_KEYS[action] || []).includes(event.code)) this.input?.onAction?.(action);
        }
      }
    };
    this._keyUp = (event) => this.down.delete(event.code);
    this._blur = () => { this.down.clear(); this.previous.clear(); this.previousPadActions.clear(); this.uiClutch = this.uiGas = this.uiBrake = 0; };
    window.addEventListener('keydown', this._keyDown, true);
    window.addEventListener('keyup', this._keyUp, true);
    window.addEventListener('blur', this._blur);
  }

  remap(action) { this.pendingRemap = action; this.onAction('remapWaiting', action); }
  setClutch(value) { this.uiClutch = clamp(value, 0, 1); }
  setGas(value) { this.uiGas = clamp(value, 0, 1); }
  setBrake(value) { this.uiBrake = clamp(value, 0, 1); }
  keyDown(action) {
    const keys = this.settings.value.controls?.[action] ?? DEFAULT_KEYS[action] ?? [];
    return keys.some((code) => this.down.has(code) || this.input?.down?.has(code));
  }
  rising(action) {
    const current = this.keyDown(action);
    const was = this.previous.has(action);
    if (current) this.previous.add(action); else this.previous.delete(action);
    return current && !was;
  }
  gamepads() {
    try { return Array.from(navigator.getGamepads?.() || []).filter(Boolean); }
    catch { return []; }
  }
  selectedGamepad() {
    const all = this.gamepads();
    const index = clamp(this.settings.value.gamepad?.index ?? 0, 0, Math.max(0, all.length - 1));
    const pad = all[index] || all.find((item) => item.connected) || null;
    this.connectedPad = pad;
    if (pad?.id && pad.id !== this.lastPadId) { this.lastPadId = pad.id; this.onAction('gamepadConnected', pad); }
    if (!pad && this.lastPadId) { const old = this.lastPadId; this.lastPadId = ''; this.onAction('gamepadDisconnected', old); }
    return pad;
  }
  read() {
    const pad = this.selectedGamepad();
    const mapping = this.settings.value.controls || DEFAULT_KEYS;
    const touch = this.input?.touch || {};
    const keys = (name) => (mapping[name] || DEFAULT_KEYS[name] || []).some((code) => this.down.has(code) || this.input?.down?.has(code));
    const gp = this.settings.value.gamepad || {};
    const actionButtons = gp.actionButtons || {};
    const padActions = new Set();
    if (pad) {
      for (const action of ['gearUp', 'gearDown', 'ignition', 'cruise', 'wipers']) {
        const index = Number(actionButtons[action]);
        if (Number.isInteger(index) && buttonValue(pad.buttons?.[index]) > 0.55) padActions.add(action);
      }
    }
    for (const action of padActions) if (!this.previousPadActions.has(action)) this.onAction(action);
    this.previousPadActions = padActions;
    const dz = clamp(gp.deadzone ?? 0.08, 0, 0.35);
    const axis = pad ? axisValue(pad.axes?.[gp.steerAxis ?? 0] ?? 0, dz, !!gp.invertSteer) : 0;
    const keyboardSteer = (keys('steerLeft') ? 1 : 0) - (keys('steerRight') ? 1 : 0);
    const touchArrows = Number(touch.steerArrows) || 0;
    const steer = clamp(keyboardSteer + (Number(touch.steer) || 0) + touchArrows - axis, -1, 1);
    const handbrake = keys('handbrake') || !!touch.hand || (pad ? buttonValue(pad.buttons?.[gp.handbrakeButton ?? 0]) > 0.55 : false);
    const pedalAxis = (index) => {
      const value = Number(pad?.axes?.[index]);
      if (!Number.isInteger(index) || index < 0 || !Number.isFinite(value)) return 0;
      const normalized = clamp((value + 1) / 2, 0, 1);
      return gp.pedalInvert ? 1 - normalized : normalized;
    };
    const throttle = Math.max(keys('throttle') ? 1 : 0, Number(touch.gas) || 0, this.uiGas, pad ? buttonValue(pad.buttons?.[gp.throttleButton ?? 7]) : 0, pedalAxis(gp.throttleAxis ?? -1));
    const brake = Math.max(keys('brake') ? 1 : 0, Number(touch.brake) || 0, this.uiBrake, pad ? buttonValue(pad.buttons?.[gp.brakeButton ?? 6]) : 0, pedalAxis(gp.brakeAxis ?? -1));
    const clutch = Math.max(keys('clutch') ? 1 : 0, this.uiClutch, pad ? buttonValue(pad.buttons?.[gp.clutchButton ?? 1]) : 0, pedalAxis(gp.clutchAxis ?? -1));
    return { throttle: clamp(throttle, 0, 1), brake: clamp(brake, 0, 1), steer, handbrake, clutch, gamepad: pad };
  }
  haptic(strong = 0.2, weak = 0.1, duration = 70) {
    const now = performance.now();
    if (now - this.lastHaptic < 170) return false;
    const actuator = this.connectedPad?.vibrationActuator;
    if (actuator?.playEffect) {
      this.lastHaptic = now;
      Promise.resolve(actuator.playEffect('dual-rumble', { duration, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })).catch(() => {});
      return true;
    }
    const legacy = this.connectedPad?.hapticActuators?.[0];
    if (legacy?.pulse) {
      this.lastHaptic = now;
      Promise.resolve(legacy.pulse(Math.round(clamp(strong, 0, 1) * 100), duration)).catch(() => {});
      return true;
    }
    return false;
  }
  dispose() {
    window.removeEventListener('keydown', this._keyDown, true);
    window.removeEventListener('keyup', this._keyUp, true);
    window.removeEventListener('blur', this._blur);
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, mergeSettings } from '../../game/features/core.mjs';
import { Controls } from '../../game/features/controls.mjs';

class FakeWindow {
  listeners = new Map();
  addEventListener(type, fn) { const list = this.listeners.get(type) || []; list.push(fn); this.listeners.set(type, list); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter((entry) => entry !== fn)); }
  dispatch(type, event) { for (const fn of this.listeners.get(type) || []) fn(event); }
}

function makeSettings(overrides = {}) {
  const value = mergeSettings(DEFAULT_SETTINGS, overrides);
  return { value, set(path, next) { let target = value; const parts = path.split('.'); for (const part of parts.slice(0,-1)) target = target[part] ??= {}; target[parts.at(-1)] = next; } };
}

test('keyboard and touch values merge into normalized driving input', () => {
  const oldWindow = globalThis.window;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = new FakeWindow();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [] } });
  try {
    const input = { down: new Set(), touch: { steer: 0.25, gas: 0.4, brake: 0, hand: false } };
    const controls = new Controls(makeSettings(), input);
    window.dispatch('keydown', { code: 'KeyW', repeat: false });
    const result = controls.read();
    assert.equal(result.throttle, 1);
    assert.equal(result.steer, 0.25);
    window.dispatch('keyup', { code: 'KeyW' });
    input.touch.gas = 0.4;
    assert.equal(controls.read().throttle, 0.4);
    controls.dispose();
  } finally {
    globalThis.window = oldWindow;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});

test('gamepad analog pedals and button actions are edge-triggered', () => {
  const oldWindow = globalThis.window;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = new FakeWindow();
  let pad = { id: 'Wheel', connected: true, axes: [0, -1, -1, -1], buttons: Array.from({length: 10}, () => ({value: 0, pressed: false})), vibrationActuator: null };
  const actions = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  try {
    const settings = makeSettings({ gamepad: { throttleAxis: 1, brakeAxis: 2, clutchAxis: 3, actionButtons: { gearUp: 5, gearDown: 4, ignition: 9, cruise: 3, wipers: 2 } } });
    const controls = new Controls(settings, { down: new Set(), touch: {} }, (...args) => actions.push(args));
    pad.axes[1] = 1; pad.axes[2] = -1; pad.axes[3] = 0;
    pad.buttons[5] = { value: 1, pressed: true };
    let result = controls.read();
    assert.equal(result.throttle, 1);
    assert.equal(result.brake, 0);
    assert.equal(result.clutch, 0.5);
    assert.equal(actions.filter(([name]) => name === 'gearUp').length, 1);
    controls.read();
    assert.equal(actions.filter(([name]) => name === 'gearUp').length, 1);
    pad.buttons[5] = { value: 0, pressed: false }; controls.read();
    pad.buttons[5] = { value: 1, pressed: true }; controls.read();
    assert.equal(actions.filter(([name]) => name === 'gearUp').length, 2);
    controls.dispose();
  } finally {
    globalThis.window = oldWindow;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});

test('remapping captures a new key and persists it', () => {
  const oldWindow = globalThis.window;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = new FakeWindow();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [] } });
  try {
    const settings = makeSettings();
    const actions = [];
    const controls = new Controls(settings, { down: new Set(), touch: {} }, (...args) => actions.push(args));
    controls.remap('ignition');
    let prevented = false, stopped = false;
    window.dispatch('keydown', { code: 'KeyP', repeat: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault(){ prevented = true; }, stopImmediatePropagation(){ stopped = true; } });
    assert.deepEqual(settings.value.controls.ignition, ['KeyP']);
    assert.equal(prevented, true);
    assert.equal(stopped, true);
    assert.ok(actions.some(([name]) => name === 'remapped'));
    controls.dispose();
  } finally {
    globalThis.window = oldWindow;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});

test('remapped base-game actions invoke the original game action bridge', () => {
  const oldWindow = globalThis.window;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = new FakeWindow();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [] } });
  try {
    const settings = makeSettings({ controls: { camera: ['KeyP'], photo: [] } });
    const invoked = [];
    const input = { down: new Set(), touch: {}, onAction: (action) => invoked.push(action) };
    const controls = new Controls(settings, input);
    let stopped = false;
    window.dispatch('keydown', { code: 'KeyP', repeat: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault(){}, stopImmediatePropagation(){ stopped = true; } });
    assert.deepEqual(invoked, ['camera']);
    assert.equal(stopped, true);
    controls.dispose();
  } finally {
    globalThis.window = oldWindow;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});


test('keyboard arrow keys and on-screen steering arrows share the steering path', () => {
  const oldWindow = globalThis.window;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  globalThis.window = new FakeWindow();
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [] } });
  try {
    const input = { down: new Set(), touch: { steer: 0, steerArrows: 0 } };
    const controls = new Controls(makeSettings(), input);
    window.dispatch('keydown', { code: 'ArrowLeft', repeat: false });
    assert.equal(controls.read().steer, 1);
    window.dispatch('keyup', { code: 'ArrowLeft' });
    window.dispatch('keydown', { code: 'ArrowRight', repeat: false });
    assert.equal(controls.read().steer, -1);
    window.dispatch('keyup', { code: 'ArrowRight' });
    input.touch.steerArrows = 1;
    assert.equal(controls.read().steer, 1);
    input.touch.steerArrows = -1;
    assert.equal(controls.read().steer, -1);
    input.touch.steerArrows = 0;
    input.touch.steer = 0.4;
    assert.equal(controls.read().steer, 0.4);
    controls.dispose();
  } finally {
    globalThis.window = oldWindow;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});

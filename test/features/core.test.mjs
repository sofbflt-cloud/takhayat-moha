import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, SettingsStore, mergeSettings, clamp } from '../../game/features/core.mjs';

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
}

test('settings merge keeps nested control and gamepad defaults', () => {
  const merged = mergeSettings(DEFAULT_SETTINGS, { gamepad: { steerAxis: 2 }, controls: { ignition: ['KeyP'] } });
  assert.equal(merged.gamepad.steerAxis, 2);
  assert.equal(merged.gamepad.brakeButton, 6);
  assert.equal(merged.gamepad.actionButtons.gearUp, 5);
  assert.deepEqual(merged.controls.ignition, ['KeyP']);
  assert.deepEqual(merged.controls.gearUp, ['KeyE']);
});

test('SettingsStore persists dotted paths without destroying siblings', () => {
  const storage = new MemoryStorage();
  const settings = new SettingsStore(storage);
  settings.set('seat.x', 0.12);
  settings.set('seat.y', -0.04);
  const reloaded = new SettingsStore(storage);
  assert.equal(reloaded.value.seat.x, 0.12);
  assert.equal(reloaded.value.seat.y, -0.04);
});

test('clamp handles invalid and out-of-range values', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp('bad', 0, 1), 0);
});

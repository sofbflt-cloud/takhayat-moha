import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, mergeSettings } from '../../game/features/core.mjs';
import { VehicleSystems } from '../../game/features/vehicle-systems.mjs';

function settings(overrides = {}) {
  const value = mergeSettings(DEFAULT_SETTINGS, overrides);
  return { value, set(path, next) { let target = value; const parts = path.split('.'); for (const part of parts.slice(0,-1)) target = target[part] ??= {}; target[parts.at(-1)] = next; } };
}
function physics() {
  return { kmh: 0, u: 0, s: 100, x: 0, gear: 1, rpm: 850, pull: 1, throttle: 0, brake: 0, slip: 0, r: 0, delta: 0, sinceShift: 1, shiftTimer: 0, shiftCount: 0, spec: { gears: 6, gearbox: 'manual' }, gearbox(dt) { this.sinceShift += dt; }, abs: 0 };
}

 test('ignition cuts throttle while off and completes starter transition', () => {
  const store = settings(); const messages = [];
  const controls = { haptic() { return false; } };
  const vehicle = new VehicleSystems(store, controls, (message) => messages.push(message));
  const game = { state: 'driving', spec: { gearbox: 'auto', wheelbase: 2.5 }, phys: physics() };
  vehicle.toggleIgnition(game);
  assert.equal(vehicle.engineState, 'OFF');
  let input = vehicle.processInput({ throttle: 1, brake: 0, steer: 0, clutch: 0 }, game, 1/60);
  assert.equal(input.throttle, 0);
  vehicle.toggleIgnition(game);
  assert.equal(vehicle.engineState, 'STARTING');
  vehicle.processInput({ throttle: 0, brake: 0, steer: 0, clutch: 0 }, game, 1.0);
  assert.equal(vehicle.engineState, 'RUNNING');
  assert.ok(messages.includes('المحرك يعمل'));
});

test('manual gearbox requires the clutch and shifts in the requested direction', () => {
  const store = settings({ manualTransmission: true });
  const vehicle = new VehicleSystems(store, { haptic() {} });
  const phys = physics();
  const game = { state: 'driving', spec: { gearbox: 'dsg', wheelbase: 2.5 }, phys };
  vehicle.processInput({ throttle: 0, brake: 0, steer: 0, clutch: 0 }, game, 1/60);
  vehicle.requestShift(1);
  phys.gearbox(0.1);
  assert.equal(phys.gear, 1);
  vehicle.clutch = 1;
  vehicle.requestShift(1);
  phys.gearbox(0.1);
  assert.equal(phys.gear, 2);
  assert.equal(phys.shiftCount, 1);
});

test('cruise control captures target and cancels on driver override', () => {
  const store = settings();
  const vehicle = new VehicleSystems(store, { haptic() {} });
  const game = { state: 'driving', spec: { gearbox: 'auto', wheelbase: 2.5 }, phys: { ...physics(), kmh: 70, u: 19.4 } };
  vehicle.toggleCruise(game);
  assert.equal(vehicle.cruiseEnabled, true);
  assert.equal(store.value.cruiseTarget, 70);
  vehicle.processInput({ throttle: 0.5, brake: 0, steer: 0, clutch: 0 }, game, 1/60);
  assert.equal(vehicle.cruiseEnabled, false);
});

test('wiper bridge preserves the game rain update signature and supports mode control', () => {
  const vehicle = new VehicleSystems(settings(), { haptic() {} });
  let received = null;
  const rain = { u: { uWipe: { value: { x: 0, set(x,y){this.x=x;this.y=y;} } }, uIn: { value: 0 } }, update(...args) { received = args; return 'rain-ok'; } };
  const game = { rain };
  vehicle.setWiperMode('HIGH');
  vehicle._installWiper(game);
  const info = { inside: true, v: 25, aspect: 1.7, time: 1, cars: [], cover: 0 };
  assert.equal(rain.update(0.016, 0.8, info), 'rain-ok');
  assert.equal(received.length, 3);
  assert.equal(received[2], info);
  assert.ok(rain.u.uWipe.value.x > 0);
});

test('seat, mirror and unsupported model actuators fail safely', () => {
  const vehicle = new VehicleSystems(settings(), { haptic() {} });
  vehicle._installModelActuators({ view: { root: { getObjectByName: () => null } } });
  assert.equal(vehicle.setDoors(true), false);
  assert.equal(vehicle.setSunroof(true), false);
  vehicle.setSeat('y', 0.15);
  vehicle.setMirror('yaw', 0.1);
  assert.equal(vehicle.settings.value.seat.y, 0.15);
  assert.equal(vehicle.settings.value.mirror.yaw, 0.1);
});

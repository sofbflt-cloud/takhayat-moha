import test from 'node:test';
import assert from 'node:assert/strict';
import { RoadSystems } from '../../game/features/road-systems.mjs';

class MemoryStorage {
  data = new Map();
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
}
const makeRoad = () => {
  const storage = new MemoryStorage(); const messages = [];
  const settings = { value: {}, set() {} };
  return { road: new RoadSystems(settings, (message) => messages.push(message), storage), storage, messages };
};
function makeGame({ s = 100, x = 0, u = 0, kmh = 0, clock = 0 } = {}) {
  const charges = []; const earnings = []; const buys = [];
  const purse = { buy(amount) { buys.push(amount); return true; }, charge(amount) { charges.push(amount); }, earn(amount) { earnings.push(amount); }, save() {} };
  return { state: 'driving', mapId: 'n11', clock, phys: { s, x, u, kmh, slip: 0 }, sim: { cars: [] }, purse, hud: { toast() {} }, _charges: charges, _earnings: earnings, _buys: buys };
}

test('traffic light applies braking at a red stop line and fines a crossing once', () => {
  const { road, messages } = makeRoad(); const game = makeGame({ s: 99, u: 10, kmh: 36, clock: 30 });
  road.config.trafficLights.push({ id: 'signal-1', s: 90, stopS: 100, cycle: 42, green: 22, yellow: 4, offset: 0, fine: 900, radiusX: 6 });
  road.previousS = 99;
  const result = road.update(game, { throttle: 1, brake: 0, steer: 0 }, 1/60);
  assert.equal(result.throttle, 0);
  assert.ok(result.brake > 0);
  game.phys.s = 101;
  road.previousS = 99;
  road.update(game, { throttle: 0, brake: 0, steer: 0 }, 1/60);
  assert.deepEqual(game._charges, [900]);
  assert.ok(messages.some((message) => message.includes('تجاوز الإشارة')));
});

test('toll booth requires payment and remembers payment during the run', () => {
  const { road } = makeRoad(); const game = makeGame({ s: 100, u: 8, kmh: 28.8 });
  road.config.tolls.push({ id: 'toll-1', s: 112, amount: 250, stopBuffer: 8, radiusX: 7 });
  const result = road.update(game, { throttle: 1, brake: 0, steer: 0 }, 1/60);
  assert.equal(result.throttle, 0);
  assert.equal(road.getStatus().payableToll.id, 'toll-1');
  assert.equal(road.payToll(game, 'toll-1'), true);
  assert.deepEqual(game._buys, [250]);
  assert.equal(road.isTollPaid('toll-1'), true);
  const afterPayment = road.update(game, { throttle: 0.4, brake: 0, steer: 0 }, 1/60);
  assert.equal(afterPayment.throttle, 0.4);
});

test('paid parking charges the elapsed time when leaving the configured zone', () => {
  const { road, messages } = makeRoad(); const game = makeGame({ s: 150, u: 0, kmh: 0, clock: 10 });
  road.config.parking.push({ id: 'parking-1', startS: 100, endS: 200, ratePerMinute: 60, graceSeconds: 0, radiusX: 10 });
  assert.equal(road.beginParking(game, 'parking-1'), true);
  game.clock = 70; game.phys.s = 220;
  road.update(game, { throttle: 0, brake: 0, steer: 0 }, 1/60);
  assert.deepEqual(game._charges, [60]);
  assert.ok(messages.some((message) => message.includes('رسوم الموقف')));
});

test('landmark discovery awards once and persists across reloads', () => {
  const { road, storage } = makeRoad(); const game = makeGame({ s: 140, x: 2 });
  road.config.landmarks.push({ id: 'landmark-1', s: 140, x: 2, radiusS: 10, radiusX: 5, reward: 700, title: 'جسر' });
  road.update(game, { throttle: 0, brake: 0, steer: 0 }, 1/60);
  road.update(game, { throttle: 0, brake: 0, steer: 0 }, 1/60);
  assert.deepEqual(game._earnings, [700]);
  const reloaded = new RoadSystems({ value: {}, set() {} }, () => {}, storage);
  assert.equal(reloaded.discovered.has('landmark-1'), true);
});

test('roundabout yields to an overlapping moving traffic vehicle', () => {
  const { road } = makeRoad(); const game = makeGame({ s: 100, u: 6, kmh: 21.6 });
  game.sim.cars.push({ s: 110, x: 0, v: 5 });
  road.config.roundabouts.push({ id: 'round-1', startS: 105, endS: 160, yieldRadius: 24, radiusX: 12 });
  const result = road.update(game, { throttle: 1, brake: 0, steer: 0 }, 1/60);
  assert.equal(result.throttle, 0.08);
  assert.equal(result.brake, 0.45);
});

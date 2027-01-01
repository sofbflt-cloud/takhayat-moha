import { clamp } from './core.mjs';

const KINDS = ['trafficLights', 'roundabouts', 'railCrossings', 'tolls', 'parking', 'landmarks'];
const emptyConfig = (route) => ({ version: 1, route, trafficLights: [], roundabouts: [], railCrossings: [], tolls: [], parking: [], landmarks: [] });

export class RoadSystems {
  constructor(settings, notify = () => {}, storage = globalThis.localStorage) {
    this.settings = settings;
    this.notify = notify;
    this.storage = storage;
    this.route = '';
    this.config = emptyConfig('n11');
    this.clock = 0;
    this.previousS = null;
    this.lastStatus = { message: 'لا توجد أحداث طريق مهيأة لهذا المسار', tone: 'neutral' };
    this.discovered = new Set();
    this.paidTollsThisRun = new Set();
    this.parkingSession = null;
    this.lastFineAt = new Map();
    this.payableToll = null;
    this.lastGame = null;
    this.loadRoute('n11');
  }

  _key(route) { return `tekhyat.road.events.${route}`; }
  _load(route) {
    try {
      const parsed = JSON.parse(this.storage?.getItem(this._key(route)) || 'null');
      if (parsed && parsed.version === 1 && parsed.route === route) {
        return { ...emptyConfig(route), ...parsed, route };
      }
    } catch (error) { console.warn('[TEKHYAT road systems] invalid local road config', error); }
    return emptyConfig(route);
  }
  _save() {
    try { this.storage?.setItem(this._key(this.route), JSON.stringify(this.config)); return true; }
    catch (error) { console.warn('[TEKHYAT road systems] could not persist route config', error); return false; }
  }
  _discoveryKey(route = this.route) { return `tekhyat.road.discovered.${route}`; }
  _loadDiscovered(route) {
    try { const parsed = JSON.parse(this.storage?.getItem(this._discoveryKey(route)) || '[]'); return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []); }
    catch { return new Set(); }
  }
  _saveDiscovered() {
    try { this.storage?.setItem(this._discoveryKey(), JSON.stringify([...this.discovered])); return true; }
    catch (error) { console.warn('[TEKHYAT road systems] could not persist discoveries', error); return false; }
  }
  loadRoute(route) {
    if (!route || route === this.route && this.config) return;
    this.route = String(route);
    this.config = this._load(this.route);
    this.discovered = this._loadDiscovered(this.route);
    this.paidTollsThisRun.clear();
    this.lastFineAt.clear();
    this.previousS = null;
    this.parkingSession = null;
    this.payableToll = null;
  }

  _id(kind) { return `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
  addAtCurrent(kind, game) {
    if (!KINDS.includes(kind)) throw new Error(`Unsupported road feature: ${kind}`);
    const p = game.phys;
    if (!p || game.state !== 'driving') {
      this.notify('ابدأ القيادة ثم ضع عنصر الطريق في الموقع المطلوب');
      return null;
    }
    const s = Math.round(p.s);
    const common = { id: this._id(kind), s, label: '' };
    let event;
    if (kind === 'trafficLights') event = { ...common, stopS: s + 8, cycle: 42, green: 22, yellow: 4, offset: 0, fine: 1800, radiusX: 6 };
    if (kind === 'roundabouts') event = { ...common, startS: s + 5, endS: s + 55, yieldRadius: 24, radiusX: 12 };
    if (kind === 'railCrossings') event = { ...common, s: s + 18, cycle: 85, closed: 23, offset: 0, warningS: 40, fine: 2500, radiusX: 7 };
    if (kind === 'tolls') event = { ...common, s: s + 12, amount: 250, stopBuffer: 8, radiusX: 7, paid: false };
    if (kind === 'parking') event = { ...common, startS: s + 3, endS: s + 103, ratePerMinute: 40, graceSeconds: 60, radiusX: 9 };
    if (kind === 'landmarks') event = { ...common, x: Number(p.x) || 0, radiusS: 35, radiusX: 14, reward: 500, title: `معلم جديد ${this.config.landmarks.length + 1}` };
    this.config[kind].push(event);
    this._save();
    this.notify(`تمت إضافة ${this._label(kind)} عند ${s} م. صدّر إعدادات الطريق بعد إكمال التوزيع.`);
    return event;
  }

  _label(kind) {
    return ({ trafficLights: 'إشارة مرور', roundabouts: 'مدار دائري', railCrossings: 'معبر سكة حديد', tolls: 'بوابة رسوم', parking: 'منطقة موقف', landmarks: 'معلم' })[kind] || kind;
  }

  remove(kind, id) {
    if (!KINDS.includes(kind)) return false;
    const before = this.config[kind].length;
    this.config[kind] = this.config[kind].filter((event) => event.id !== id);
    if (this.config[kind].length !== before) this._save();
    return this.config[kind].length !== before;
  }

  exportConfig() { return structuredClone(this.config); }

  payToll(game, id) {
    const event = this.config.tolls.find((item) => item.id === id);
    if (!event || this.paidTollsThisRun.has(id)) return false;
    const purse = game.purse;
    if (!purse?.buy || !purse.buy(Math.round(event.amount))) {
      this.notify(`الرصيد غير كافٍ لدفع رسوم العبور: ${Math.round(event.amount).toLocaleString('fr-FR')} دج`);
      return false;
    }
    this.paidTollsThisRun.add(id);
    this.payableToll = null;
    this.notify(`تم دفع رسوم العبور: ${Math.round(event.amount).toLocaleString('fr-FR')} دج`);
    return true;
  }

  isTollPaid(id) { return this.paidTollsThisRun.has(id); }

  beginParking(game, id) {
    const event = this.config.parking.find((item) => item.id === id);
    if (!event || this.parkingSession || game.phys.kmh > 2.5 || game.phys.s < event.startS || game.phys.s > event.endS) {
      this.notify('توقف داخل منطقة الموقف أولاً لبدء احتساب الوقت');
      return false;
    }
    this.clock = Number.isFinite(game.clock) ? game.clock : this.clock;
    this.parkingSession = { id, startedAt: this.clock, route: this.route };
    this.notify('بدأ توقيت الموقف');
    return true;
  }

  _fine(game, event, reason) {
    const now = this.clock;
    const last = this.lastFineAt.get(event.id) ?? -Infinity;
    if (now - last < 8) return;
    this.lastFineAt.set(event.id, now);
    const amount = Math.round(event.fine || 1800);
    game.purse?.charge?.(amount);
    game.purse?.save?.();
    this.notify(`${reason}: غرامة ${amount.toLocaleString('fr-FR')} دج`);
  }

  update(game, input, dt) {
    this.lastGame = game;
    this.loadRoute(game.mapId || 'n11');
    this.clock = Number.isFinite(game.clock) ? game.clock : this.clock + dt;
    const p = game.phys;
    if (!p || game.state !== 'driving') {
      this.previousS = p?.s ?? this.previousS;
      this.lastStatus = { message: 'أنظمة الطريق في وضع الاستعداد', tone: 'neutral' };
      return input;
    }
    const previousS = this.previousS ?? p.s;
    const speedMs = Math.max(0, Number(p.u) || 0);
    const stoppingDistance = clamp((speedMs * speedMs) / (2 * 4.4) + 7, 9, 85);
    const lateral = Number(p.x) || 0;
    let status = { message: 'الطريق مفتوح', tone: 'neutral' };

    for (const event of this.config.trafficLights) {
      const stopS = Number(event.stopS ?? event.s);
      if (!Number.isFinite(stopS) || Math.abs(lateral) > (event.radiusX ?? 6)) continue;
      const cycle = Math.max(8, Number(event.cycle) || 42);
      const green = clamp(event.green ?? 22, 1, cycle - 2);
      const yellow = clamp(event.yellow ?? 4, 1, cycle - green - 1);
      const phase = ((this.clock + (Number(event.offset) || 0)) % cycle + cycle) % cycle;
      const color = phase < green ? 'green' : phase < green + yellow ? 'yellow' : 'red';
      const distance = stopS - p.s;
      if (distance > -2 && distance < stoppingDistance + 20 && color !== 'green') {
        if (color === 'red' || distance > stoppingDistance) {
          input.throttle = 0;
          input.brake = Math.max(input.brake, clamp((stoppingDistance + 10 - Math.max(0, distance)) / 18, 0.35, 1));
        }
        status = { message: color === 'red' ? 'إشارة حمراء — توقف' : 'إشارة صفراء — استعد للتوقف', tone: color === 'red' ? 'danger' : 'warning', id: event.id };
      }
      if (previousS < stopS && p.s >= stopS && color === 'red') this._fine(game, event, 'تجاوز الإشارة الحمراء');
    }

    for (const event of this.config.roundabouts) {
      if (p.s < event.startS - stoppingDistance || p.s > event.endS) continue;
      const cars = game.sim?.cars || [];
      const conflict = cars.some((car) => {
        const ds = Math.abs((car.s ?? Infinity) - p.s);
        const dx = Math.abs((car.x ?? Infinity) - lateral);
        return ds < (event.yieldRadius ?? 24) && dx < 6 && (car.v ?? 0) > 2;
      });
      if (conflict && p.s < event.startS + 6) {
        input.throttle = Math.min(input.throttle, 0.08);
        input.brake = Math.max(input.brake, 0.45);
        status = { message: 'مدار دائري — أفسح الأولوية للمركبات داخله', tone: 'warning', id: event.id };
      }
    }

    for (const event of this.config.railCrossings) {
      const cycle = Math.max(20, Number(event.cycle) || 85);
      const closed = clamp(event.closed ?? 23, 5, cycle - 5);
      const phase = ((this.clock + (Number(event.offset) || 0)) % cycle + cycle) % cycle;
      const isClosed = phase < closed;
      const distance = Number(event.s) - p.s;
      if (Math.abs(lateral) > (event.radiusX ?? 7)) continue;
      if (isClosed && distance > -4 && distance < stoppingDistance + (event.warningS ?? 40)) {
        input.throttle = 0;
        input.brake = Math.max(input.brake, clamp((stoppingDistance + 7 - Math.max(0, distance)) / 15, 0.55, 1));
        status = { message: 'معبر السكة مغلق — القطار يمر، توقف قبل الحاجز', tone: 'danger', id: event.id };
      }
      if (previousS < event.s && p.s >= event.s && isClosed) this._fine(game, event, 'تجاوز حاجز السكة الحديدية');
    }

    this.payableToll = null;
    for (const event of this.config.tolls) {
      if (this.paidTollsThisRun.has(event.id) || Math.abs(lateral) > (event.radiusX ?? 7)) continue;
      const distance = Number(event.s) - p.s;
      if (distance > -1 && distance < stoppingDistance + (event.stopBuffer ?? 8)) {
        input.throttle = 0;
        input.brake = Math.max(input.brake, clamp((stoppingDistance + 5 - Math.max(0, distance)) / 12, 0.5, 1));
        this.payableToll = event;
        status = { message: `بوابة رسوم — ادفع ${Math.round(event.amount)} دج قبل العبور`, tone: 'warning', id: event.id, action: 'pay' };
      }
    }

    for (const event of this.config.parking) {
      const inside = p.s >= event.startS && p.s <= event.endS && Math.abs(lateral) < (event.radiusX ?? 9);
      if (inside && this.parkingSession?.id === event.id) status = { message: 'الموقف نشط — يتم احتساب مدة الوقوف', tone: 'neutral', id: event.id };
      if (!inside && this.parkingSession?.id === event.id) {
        const minutes = Math.max(0, (this.clock - this.parkingSession.startedAt) / 60 - (event.graceSeconds ?? 60) / 60);
        const amount = Math.round(minutes * (event.ratePerMinute || 40));
        if (amount > 0) { game.purse?.charge?.(amount); game.purse?.save?.(); this.notify(`رسوم الموقف: ${amount.toLocaleString('fr-FR')} دج`); }
        else this.notify('تم إنهاء الوقوف دون رسوم');
        this.parkingSession = null;
      }
    }

    for (const event of this.config.landmarks) {
      if (this.discovered.has(event.id)) continue;
      if (Math.abs(p.s - event.s) <= (event.radiusS ?? 35) && Math.abs(lateral - (event.x ?? 0)) <= (event.radiusX ?? 14)) {
        this.discovered.add(event.id);
        this._saveDiscovered();
        const reward = Math.max(0, Math.round(event.reward || 500));
        game.purse?.earn?.(reward);
        game.purse?.save?.();
        this.notify(`اكتشفت ${event.title || 'معلماً جزائرياً'} — مكافأة ${reward.toLocaleString('fr-FR')} دج`);
        status = { message: `تم اكتشاف ${event.title || 'معلم جديد'}`, tone: 'success', id: event.id };
      }
    }

    this.previousS = p.s;
    if (status.message !== this.lastStatus.message && status.tone !== 'neutral') this.notify(status.message);
    this.lastStatus = status;
    return input;
  }

  getStatus() {
    return { ...this.lastStatus, configured: Object.fromEntries(KINDS.map((kind) => [kind, this.config[kind].length])), payableToll: this.payableToll };
  }
}

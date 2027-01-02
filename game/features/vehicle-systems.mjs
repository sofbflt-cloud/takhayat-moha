import { clamp } from './core.mjs';

export class VehicleSystems {
  constructor(settings, controls, notify = () => {}) {
    this.settings = settings;
    this.controls = controls;
    this.notify = notify;
    this.engineState = settings.value.ignition || 'RUNNING';
    this.startTimer = 0;
    this.clutch = 0;
    this.pendingShift = 0;
    this.cruiseIntegral = 0;
    this.cruiseEnabled = !!settings.value.cruiseEnabled;
    this.stallTimer = 0;
    this.lastPhysics = null;
    this.lastSlip = 0;
    this.wiperMode = settings.value.wiperMode || 'AUTO';
    this.wiperTimer = 0;
    this.wiperPhase = 0;
    this.washerTimer = 0;
    this.lastRain = null;
    this.lastChase = null;
    this.lastMirror = null;
    this.lastView = null;
    this.windowOpen = false;
    this.doorSupport = false;
    this.sunroofSupport = false;
    this.sunroofOpen = false;
    this.doorsOpen = false;
    this.sunroofBase = null;
    this.doorBase = [];
    this.hapticCool = 0;
  }

  isManual(game) {
    return !!this.settings.value.manualTransmission || game.spec?.gearbox === 'manual';
  }

  _playEngineStateSound(game, event) {
    const sound = game?.sound;
    if (!sound) return false;

    const emit = () => {
      const context = sound.ctx;
      if (!context || !sound.bus || context.state === 'closed') return false;
      const at = context.currentTime + 0.015;
      const burst = (...args) => {
        try { sound.burst?.(...args); } catch (error) { console.warn('[نطيرو] engine transition sound failed', error); }
      };

      if (event === 'shutdown') {
        burst(0.22, 'lowpass', 220, 52, 0.85, 0.09);
        return true;
      }
      if (event === 'stall') {
        burst(0.11, 'lowpass', 190, 55, 0.8, 0.12);
        burst(0.085, 'bandpass', 760, 220, 1.2, 0.065, 0.07);
        return true;
      }
      if (event === 'fired') {
        burst(0.045, 'highpass', 3600, 1100, 1, 0.028);
        return true;
      }
      if (event !== 'starter') return false;

      const diesel = !!game.spec?.diesel;
      const crank = context.createOscillator();
      const whirr = context.createOscillator();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      crank.type = 'sawtooth';
      whirr.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = diesel ? 390 : 560;
      crank.frequency.setValueAtTime(diesel ? 63 : 86, at);
      crank.frequency.exponentialRampToValueAtTime(diesel ? 43 : 58, at + 0.62);
      whirr.frequency.setValueAtTime(diesel ? 132 : 178, at);
      whirr.frequency.exponentialRampToValueAtTime(diesel ? 91 : 124, at + 0.62);
      envelope.gain.setValueAtTime(0.0001, at);
      envelope.gain.linearRampToValueAtTime(diesel ? 0.082 : 0.068, at + 0.045);
      envelope.gain.setValueAtTime(diesel ? 0.062 : 0.052, at + 0.23);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.66);
      crank.connect(filter);
      whirr.connect(filter);
      filter.connect(envelope).connect(sound.bus);
      crank.start(at);
      whirr.start(at);
      crank.stop(at + 0.68);
      whirr.stop(at + 0.68);
      burst(0.04, 'bandpass', 2600, 850, 1, 0.025);
      return true;
    };

    try {
      if (sound.ctx) return emit();
      sound.start?.();
      const ready = sound.starting;
      if (ready && typeof ready.then === 'function') {
        ready.then(emit).catch((error) => console.warn('[نطيرو] engine audio could not start', error));
        return true;
      }
    } catch (error) {
      console.warn('[نطيرو] engine audio transition skipped', error);
    }
    return false;
  }

  toggleIgnition(game = null) {
    if (this.engineState === 'RUNNING') {
      this.engineState = 'OFF';
      this.cruiseEnabled = false;
      this._playEngineStateSound(game, 'shutdown');
      this.notify('تم إطفاء المحرك');
    } else {
      if (game && this.isManual(game) && this.clutch < 0.65) { this.notify('اضغط القابض قبل تشغيل المحرك'); return false; }
      this.engineState = 'STARTING';
      this.startTimer = 0.95;
      this.stallTimer = 0;
      this._playEngineStateSound(game, 'starter');
      this.notify('جاري تشغيل المحرك…');
    }
    this.settings.set('ignition', this.engineState);
    this.settings.set('cruiseEnabled', this.cruiseEnabled);
    return true;
  }

  setIgnition(state) {
    if (!['OFF', 'STARTING', 'RUNNING', 'STALLED'].includes(state)) return;
    this.engineState = state;
    this.settings.set('ignition', state);
  }

  requestShift(direction) {
    this.pendingShift = Math.sign(direction);
  }

  toggleCruise(game) {
    if (this.cruiseEnabled) {
      this.cruiseEnabled = false;
      this.cruiseIntegral = 0;
      this.notify('تم إلغاء مثبت السرعة');
      this.settings.set('cruiseEnabled', false);
      return;
    }
    if (this.engineState !== 'RUNNING' || game.state !== 'driving' || game.phys.kmh < 30) {
      this.notify('مثبت السرعة متاح أثناء القيادة فوق 30 كم/س');
      return;
    }
    this.cruiseEnabled = true;
    this.settings.set('cruiseEnabled', true);
    this.settings.set('cruiseTarget', Math.round(game.phys.kmh));
    this.notify(`تم تثبيت السرعة عند ${Math.round(game.phys.kmh)} كم/س`);
  }

  setCruiseTarget(value) {
    this.settings.set('cruiseTarget', clamp(value, 30, 180));
  }

  setSpeedLimit(value) {
    this.settings.set('speedLimit', clamp(value, 30, 220));
  }

  setWiperMode(mode) {
    if (!['OFF', 'AUTO', 'INTERMITTENT', 'LOW', 'HIGH'].includes(mode)) return;
    this.wiperMode = mode;
    this.wiperTimer = 0;
    this.settings.set('wiperMode', mode);
    this.notify(`المساحات: ${mode}`);
  }

  cycleWipers() {
    const modes = ['OFF', 'INTERMITTENT', 'LOW', 'HIGH', 'AUTO'];
    const next = modes[(modes.indexOf(this.wiperMode) + 1) % modes.length];
    this.setWiperMode(next);
  }

  washer() {
    this.washerTimer = 1.6;
    this.notify('تم تشغيل بخاخ الزجاج');
  }

  setSeat(axis, value) {
    if (!['x', 'y', 'z'].includes(axis)) return;
    this.settings.set(`seat.${axis}`, clamp(value, -0.25, 0.25));
  }

  setMirror(axis, value) {
    if (!['yaw', 'pitch'].includes(axis)) return;
    this.settings.set(`mirror.${axis}`, clamp(value, -0.18, 0.18));
  }

  _installPhysics(game) {
    const phys = game.phys;
    if (!phys || phys === this.lastPhysics) return;
    this.lastPhysics = phys;
    phys.absEnabled = this.settings.value.abs !== false;
    const originalGearbox = phys.gearbox.bind(phys);
    const systems = this;
    phys.gearbox = function (dt) {
      if (!systems.isManual(game)) return originalGearbox(dt);
      this.sinceShift += dt;
      this.coast = this.throttle < 0.1 ? this.coast + dt : 0;
      if (this.shiftTimer > 0) {
        this.shiftTimer = Math.max(0, this.shiftTimer - dt);
        return;
      }
      const direction = systems.pendingShift;
      if (direction && systems.clutch >= 0.68 && this.sinceShift >= 0.08) {
        const next = clamp(this.gear + direction, 1, this.spec.gears);
        if (next !== this.gear) {
          this.gear = next;
          this.shiftDir = direction;
          this.shiftCount++;
          this.shiftTimer = this.spec.gearbox === 'dsg' ? 0.12 : 0.2;
          this.sinceShift = 0;
        }
        systems.pendingShift = 0;
      } else if (direction && systems.clutch < 0.68) {
        systems.pendingShift = 0;
        systems.notify('اضغط القابض بالكامل قبل تبديل السرعة');
      }
    };
  }

  _installWiper(game) {
    const rain = game.rain;
    if (!rain || rain === this.lastRain || typeof rain.update !== 'function') return;
    this.lastRain = rain;
    const original = rain.update.bind(rain);
    const systems = this;
    rain.update = function (dt, intensity, info) {
      const result = original(dt, intensity, info);
      const uniform = this.u?.uWipe?.value;
      if (!uniform || !info) return result;
      const mode = systems.wiperMode;
      const inside = !!info.inside;
      const rainLevel = Number(intensity) || 0;
      const speed = mode === 'HIGH' ? 0.62 : mode === 'LOW' ? 1.15 : mode === 'INTERMITTENT' ? 1.7 : mode === 'AUTO' ? (rainLevel > 0.35 ? 0.9 : 1.55) : Infinity;
      if (mode === 'OFF' && inside && systems.washerTimer <= 0) {
        this.u.uIn.value = 0;
        uniform.x = systems.wiperPhase;
      } else {
        this.u.uIn.value = +inside;
        let factor = 1;
        if (mode === 'INTERMITTENT') {
          systems.wiperTimer += dt;
          factor = systems.wiperTimer % 2.4 < 0.75 ? 1 : 0;
        }
        if (systems.washerTimer > 0) { factor = 2.8; systems.washerTimer = Math.max(0, systems.washerTimer - dt); }
        if (Number.isFinite(speed) || systems.washerTimer > 0) {
          systems.wiperPhase = (systems.wiperPhase + dt * factor / (Number.isFinite(speed) ? speed : 0.85)) % 1;
          uniform.set(systems.wiperPhase, mode === 'HIGH' ? 1.15 : mode === 'LOW' ? 1.45 : 1.7);
        }
      }
      return result;
    };
  }

  _installCamera(game) {
    if (game.chase && game.chase !== this.lastChase && typeof game.chase.update === 'function') {
      this.lastChase = game.chase;
      const original = game.chase.update.bind(game.chase);
      const systems = this;
      game.chase.update = function (...args) {
        const result = original(...args);
        if (this.mode === 'phone' && this.cam?.position) {
          const seat = systems.settings.value.seat;
          const yaw = this.cam.rotation?.y || 0;
          const right = Number(seat.x) || 0;
          const forward = Number(seat.z) || 0;
          this.cam.position.x += right * Math.cos(yaw) + forward * Math.sin(yaw);
          this.cam.position.z += forward * Math.cos(yaw) - right * Math.sin(yaw);
          this.cam.position.y += Number(seat.y) || 0;
        }
        return result;
      };
    }
    if (game.mirror && game.mirror !== this.lastMirror && typeof game.mirror.render === 'function') {
      this.lastMirror = game.mirror;
      const original = game.mirror.render.bind(game.mirror);
      const systems = this;
      game.mirror.render = function (renderer, scene, x, y, bend) {
        const adjust = (camera) => {
          bend?.(camera);
          const mirror = systems.settings.value.mirror;
          if (camera.rotation) {
            camera.rotation.y += Number(mirror.yaw) || 0;
            camera.rotation.x += Number(mirror.pitch) || 0;
          }
        };
        return original(renderer, scene, x, y, adjust);
      };
    }
  }

  _installModelActuators(game) {
    const view = game.view;
    if (!view || view === this.lastView) return;
    this.lastView = view;
    const root = view.model || view.body || view.root;
    const find = (name) => root?.getObjectByName?.(name) || null;
    this.doorNodes = ['door_FL', 'door_FR', 'door_RL', 'door_RR'].map(find);
    this.sunroofNode = find('sunroof') || find('roof_sun');
    this.doorSupport = this.doorNodes.some(Boolean);
    this.doorBase = this.doorNodes.map((node) => node ? { rotationY: node.rotation.y, hingeX: node.position.x } : null);
    this.sunroofSupport = !!this.sunroofNode;
    this.sunroofBase = this.sunroofNode ? { x: this.sunroofNode.position.x, y: this.sunroofNode.position.y, z: this.sunroofNode.position.z } : null;
    this.glassNode = find('glass');
  }

  setWindows(open) {
    this.windowOpen = !!open;
    if (this.glassNode) this.glassNode.visible = !this.windowOpen;
    return !!this.glassNode;
  }

  setDoors(open) {
    if (!this.doorSupport) return false;
    this.doorNodes.forEach((node, index) => {
      if (!node) return;
      const base = this.doorBase[index];
      node.rotation.y = (base?.rotationY || 0) + (open ? (base?.hingeX > 0 ? -0.62 : 0.62) : 0);
    });
    this.doorsOpen = !!open;
    return true;
  }

  toggleDoors() { return this.setDoors(!this.doorsOpen); }

  setSunroof(open) {
    if (!this.sunroofNode || !this.sunroofBase) return false;
    this.sunroofNode.position.y = this.sunroofBase.y + (open ? 0.08 : 0);
    this.sunroofOpen = !!open;
    return true;
  }

  toggleSunroof() { return this.setSunroof(!this.sunroofOpen); }

  processInput(input, game, dt) {
    this._installPhysics(game);
    this._installWiper(game);
    this._installCamera(game);
    this._installModelActuators(game);
    const phys = game.phys;
    if (!phys) return input;
    const driving = game.state === 'driving';
    this.clutch = this.isManual(game) ? clamp(input.clutch || 0, 0, 1) : 0;
    phys.absEnabled = this.settings.value.abs !== false;

    if (this.engineState === 'STARTING') {
      this.startTimer = Math.max(0, this.startTimer - dt);
      if (this.startTimer === 0) {
        this.engineState = 'RUNNING';
        this.settings.set('ignition', 'RUNNING');
        this._playEngineStateSound(game, 'fired');
        this.notify('المحرك يعمل');
      }
    }

    const result = { ...input };
    delete result.clutch;
    delete result.gamepad;

    if (driving && this.engineState !== 'RUNNING') {
      result.throttle = 0;
      phys.pull = 0;
      this.cruiseEnabled = false;
    } else if (driving && this.isManual(game) && this.clutch > 0.02) {
      const basePull = clamp(phys.pull ?? 1, 0, 1.4);
      phys.pull = basePull * (1 - this.clutch);
    }

    if (this.cruiseEnabled && driving && this.engineState === 'RUNNING') {
      if (result.brake > 0.08 || input.throttle > 0.22 || this.clutch > 0.15 || phys.kmh < 20) {
        this.cruiseEnabled = false;
        this.cruiseIntegral = 0;
        this.settings.set('cruiseEnabled', false);
      } else {
        const error = clamp(this.settings.value.cruiseTarget - phys.kmh, -35, 35);
        this.cruiseIntegral = clamp(this.cruiseIntegral + error * dt, -18, 18);
        result.throttle = clamp(0.18 + error * 0.035 + this.cruiseIntegral * 0.004, 0, 0.78);
        if (error < -5) result.brake = Math.max(result.brake, clamp(-error * 0.012, 0, 0.28));
      }
    }

    const speedLimit = clamp(this.settings.value.speedLimit ?? 130, 30, 220);
    if (driving && phys.kmh > speedLimit) {
      const overspeed = phys.kmh - speedLimit;
      result.throttle *= clamp(1 - overspeed / 18, 0, 1);
      if (overspeed > 5) result.brake = Math.max(result.brake, clamp(overspeed / 50, 0, 0.22));
    }

    if (driving && this.settings.value.tcs !== false && result.throttle > 0.04) {
      const excessSlip = clamp((phys.slip - 0.09) / 0.65, 0, 1);
      result.throttle *= 1 - excessSlip * 0.68;
    }

    if (driving && this.settings.value.esp !== false && phys.kmh > 18) {
      const expectedYaw = phys.u * Math.tan(phys.delta || 0) / Math.max(1.8, game.spec.wheelbase || 2.5);
      const yawError = phys.r - expectedYaw;
      const correction = clamp(yawError * 0.055, -0.16, 0.16);
      result.steer = clamp(result.steer - correction, -1, 1);
      if (Math.abs(yawError) > 0.9) result.throttle *= 0.82;
    }

    if (driving && this.isManual(game) && this.engineState === 'RUNNING') {
      const wrongGearStart = phys.kmh < 3.5 && phys.gear > 1 && this.clutch < 0.15 && result.throttle > 0.14;
      this.stallTimer = wrongGearStart ? this.stallTimer + dt : Math.max(0, this.stallTimer - dt * 2.5);
      if (this.stallTimer > 0.48) {
        this.engineState = 'STALLED';
        this.settings.set('ignition', 'STALLED');
        this.cruiseEnabled = false;
        phys.pull = 0;
        result.throttle = 0;
        this._playEngineStateSound(game, 'stall');
        this.notify('توقف المحرك: اضغط القابض ثم أعد التشغيل بالمفتاح I');
      }
    }

    return result;
  }

  afterStep(game, dt) {
    const phys = game.phys;
    if (!phys) return;
    if (this.engineState !== 'RUNNING') {
      phys.rpm = Math.max(0, phys.rpm * Math.exp(-Math.max(dt, 0) * (this.engineState === 'STARTING' ? 1.2 : 7)));
      phys.pull = 0;
    }
    const slip = Number(phys.slip) || 0;
    if (slip > 0.58 && this.settings.value.tcs !== false) this.controls.haptic(0.08, Math.min(0.35, slip * 0.25), 55);
    if (phys.abs > 0.65 && this.settings.value.abs !== false) this.controls.haptic(0.12, 0.1, 50);
    this.lastSlip = slip;
  }

  status(game) {
    const p = game.phys;
    return {
      engine: this.engineState,
      manual: this.isManual(game),
      clutch: this.clutch,
      gear: p?.gear ?? 0,
      rpm: Math.round(p?.rpm ?? 0),
      speed: Math.round(p?.kmh ?? 0),
      abs: this.settings.value.abs !== false,
      tcs: this.settings.value.tcs !== false,
      esp: this.settings.value.esp !== false,
      cruise: this.cruiseEnabled,
      target: this.settings.value.cruiseTarget,
      wipers: this.wiperMode,
      doors: this.doorSupport,
      sunroof: this.sunroofSupport,
      windows: !!this.glassNode,
      doorsOpen: this.doorsOpen,
      sunroofOpen: this.sunroofOpen
    };
  }
}

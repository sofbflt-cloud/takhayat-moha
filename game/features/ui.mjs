import { downloadJson, clamp } from './core.mjs';

const ESC = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TOGGLE = (name, label, checked, hint = '') => `
  <label class="switch-row"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span>
  <input type="checkbox" data-setting="${name}" ${checked ? 'checked' : ''}><i></i></label>`;
const RANGE = (name, label, value, min, max, step, unit = '') => `
  <label class="range-row"><span><b>${label}</b><output>${value}${unit}</output></span>
  <input type="range" data-range="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;

export class FeatureUI {
  constructor({ settings, vehicle, controls, road, hudEditor, game }) {
    this.settings = settings;
    this.vehicle = vehicle;
    this.controls = controls;
    this.road = road;
    this.hudEditor = hudEditor;
    this.game = game;
    this.tab = 'vehicle';
    this.host = document.createElement('div');
    this.host.dataset.n11Extension = 'true';
    this.shadow = this.host.attachShadow({ mode: 'open' });
    document.body.append(this.host);
    this._build();
    this._refreshTimer = setInterval(() => this.refreshStatus(), 350);
    this._resize = () => this._clampPanel();
    window.addEventListener('resize', this._resize);
  }

  _build() {
    this.shadow.innerHTML = `
      <style>
        :host{all:initial;color-scheme:dark;font-family:Arial,"Cairo",sans-serif;}
        *{box-sizing:border-box}
        .fab{position:fixed;z-index:2147482000;right:20px;bottom:20px;width:54px;height:54px;border:1px solid #e8bc70;border-radius:18px;background:linear-gradient(145deg,#d5a04a,#8d6124);color:#17130d;font-weight:900;font-size:23px;cursor:pointer;box-shadow:0 12px 34px #0009;pointer-events:auto;transition:transform .18s ease,box-shadow .18s ease}.fab:hover{transform:translateY(-2px);box-shadow:0 16px 40px #000b}.fab:focus-visible{outline:3px solid #f7d796;outline-offset:3px}
        .backdrop{position:fixed;inset:0;z-index:2147481998;background:rgba(3,8,12,.68);backdrop-filter:blur(5px);opacity:0;visibility:hidden;transition:opacity .2s ease,visibility .2s ease;pointer-events:none}.backdrop.open{opacity:1;visibility:visible;pointer-events:auto}.panel{position:fixed;z-index:2147481999;left:50%;top:50%;width:min(960px,calc(100vw - 36px));height:min(84vh,820px);max-height:84vh;background:linear-gradient(155deg,#182630f8,#101820fb);border:1px solid #52636d;border-radius:22px;color:#edf2f4;box-shadow:0 28px 100px #000c;overflow:hidden;display:none;pointer-events:auto;backdrop-filter:blur(18px);transform:translate(-50%,-50%);transform-origin:center center}
        .panel.open{display:flex;flex-direction:column}.titlebar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 22px;background:linear-gradient(110deg,#0d151c,#1c2d38);border-bottom:1px solid #42515a;cursor:move;touch-action:none;user-select:none}.brand{font-weight:900;color:#f4d28a;font-size:17px;letter-spacing:.5px}.sub{font-size:11px;color:#aab8c0;margin-top:4px}.title-actions{display:flex;gap:8px}.iconbtn,.btn{border:1px solid #53656e;border-radius:9px;background:#22323d;color:#edf2f4;padding:8px 10px;font:inherit;font-size:12px;cursor:pointer}.iconbtn{padding:6px 9px}.btn.primary{background:#9a6c27;border-color:#d8ad5c;color:#fff}.btn.danger{background:#6a3434;border-color:#a75f5f}.btn:disabled{opacity:.4;cursor:not-allowed}
        .statusbar{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:11px 22px;background:#14212a;font-size:12px;color:#c8d3d8;border-bottom:1px solid #253943}.statusbar b{color:#fff}.pill{border-radius:99px;padding:4px 8px;background:#30444f;color:#d6e0e3}.pill.good{background:#20543d;color:#bdf5cf}.pill.warn{background:#70502a;color:#ffe0a6}.pill.bad{background:#6c3030;color:#ffd0d0}
        nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:13px 20px;background:#111a21;border-bottom:1px solid #293b45}.tab{border:1px solid transparent;background:#24343e;color:#b9c6cc;padding:12px 8px;border-radius:12px;font:inherit;font-size:12px;cursor:pointer;transition:background .15s ease,border-color .15s ease}.tab:hover{background:#304550}.tab.active{background:linear-gradient(135deg,#b98539,#8d6228);border-color:#e1b66d;color:#fff;font-weight:800;box-shadow:0 5px 16px #0004}.content{overflow:auto;padding:18px 20px 22px;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:14px}.section{border:1px solid #344752;border-radius:16px;padding:16px;margin:0;background:linear-gradient(155deg,#1b2a34,#15212a);box-shadow:0 8px 22px #0002;min-width:0}.section h3{font-size:13px;margin:0 0 12px;color:#f2d39a;letter-spacing:.1px}.muted{font-size:10px;color:#aab8c0;line-height:1.6}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:7px}.row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.row.between{justify-content:space-between}.switch-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #2b3b44;font-size:12px}.switch-row:last-child{border-bottom:0}.switch-row small{display:block;font-size:10px;color:#95a5ad;margin-top:3px}.switch-row input{accent-color:#c18b3d;width:17px;height:17px}.range-row{display:block;margin:9px 0;font-size:12px}.range-row span{display:flex;justify-content:space-between;gap:8px;margin-bottom:6px}.range-row output{color:#f3d08e;font-variant-numeric:tabular-nums}.range-row input{width:100%;accent-color:#c18b3d}.keyrow{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #2b3b44;font-size:11px}.keyrow code{color:#f3d08e;background:#273741;padding:4px 6px;border-radius:6px}.event{border-top:1px solid #344752;padding:8px 0;font-size:11px}.event:first-of-type{border-top:0}.event strong{color:#f2d39a}.empty{padding:12px;border:1px dashed #4d5d66;border-radius:10px;text-align:center;color:#adbac0;font-size:11px;line-height:1.7}.road-alert{border-radius:11px;padding:10px;background:#293943;font-size:12px;line-height:1.6}.road-alert.danger{background:#652f32}.road-alert.warning{background:#684c26}.road-alert.success{background:#20513b}.clutch{height:50px;min-width:110px;background:#384c58;border:1px solid #91a2a9;border-radius:10px;color:#fff;touch-action:none;font-weight:800}.footer{padding:11px 20px;border-top:1px solid #344752;color:#93a3aa;font-size:10px;line-height:1.5;background:#111a21}.n11-edit-layer{position:fixed;inset:0;z-index:2147481900;pointer-events:none;display:none}.n11-edit-layer.active{display:block;pointer-events:none}.n11-hud-outline{position:fixed;border:2px dashed #f2b84e;background:#f2b84e12;pointer-events:auto;cursor:move;touch-action:none}.n11-hud-outline.selected{border:3px solid #44d7f0;background:#44d7f018}
        @media(max-width:700px){.panel{left:10px;top:10px;width:calc(100vw - 20px);height:calc(100vh - 20px);height:calc(100dvh - 20px);max-height:none;transform:none;border-radius:17px}.fab{right:14px;bottom:14px;width:50px;height:50px;border-radius:16px}.content{grid-template-columns:minmax(0,1fr);padding:12px;gap:10px}.titlebar{padding:14px}.brand{font-size:15px}.statusbar{padding:9px 14px}nav{padding:9px 12px;gap:5px}.tab{padding:10px 4px;font-size:11px}.section{padding:13px}.footer{padding:9px 13px}}@media(max-height:560px) and (min-width:701px){.panel{height:94vh;max-height:94vh}.content{padding:10px 14px;gap:9px}.titlebar{padding:10px 16px}.statusbar{padding:7px 16px}nav{padding:7px 16px}.section{padding:10px}.footer{padding:7px 16px}}
      </style>
      <button class="fab" id="fab" type="button" aria-label="فتح إعدادات اللعبة" title="الإعدادات">⚙</button>
      <div class="backdrop" id="backdrop" aria-hidden="true"></div><section class="panel" id="panel" role="dialog" aria-modal="true" aria-label="إعدادات اللعبة">
        <header class="titlebar" id="titlebar"><div><div class="brand">TEKHYAT N11</div><div class="sub">مركز القيادة والإعدادات</div></div><div class="title-actions"><button class="iconbtn" data-action="hudEdit" aria-label="محرر الواجهة">HUD</button><button class="iconbtn" data-action="close" aria-label="إغلاق الإعدادات">✕</button></div></header>
        <div class="statusbar"><span id="engineStatus">المحرك: يعمل</span><span class="pill" id="speedStatus">0 كم/س</span></div>
        <nav><button class="tab active" data-tab="vehicle">السيارة</button><button class="tab" data-tab="controls">التحكم</button><button class="tab" data-tab="road">الطريق</button><button class="tab" data-tab="hud">HUD</button></nav>
        <div class="content" id="content"></div>
        <footer class="footer">تحفظ التغييرات تلقائياً على هذا الجهاز</footer>
      </section>`;
    this.fab = this.shadow.querySelector('#fab');
    this.panel = this.shadow.querySelector('#panel');
    this.backdrop = this.shadow.querySelector('#backdrop');
    this.content = this.shadow.querySelector('#content');
    this.shadow.querySelector('#fab').addEventListener('click', () => this.toggle());
    this.backdrop.addEventListener('click', () => this.toggle(false));
    this._escape = (event) => { if (event.key === 'Escape' && this.panel.classList.contains('open')) this.toggle(false); };
    window.addEventListener('keydown', this._escape);
    this.shadow.addEventListener('click', (event) => this._click(event));
    this.shadow.addEventListener('change', (event) => this._change(event));
    this.shadow.addEventListener('input', (event) => this._input(event));
    this.shadow.addEventListener('pointerdown', (event) => this._pointerDown(event));
    this.shadow.addEventListener('pointerup', () => this.controls.setClutch(0));
    this.shadow.addEventListener('pointercancel', () => this.controls.setClutch(0));
    this._makeDraggable();
    this.renderTab();
  }

  toggle(force) { const open = force ?? !this.panel.classList.contains('open'); this.panel.classList.toggle('open', open); this.backdrop.classList.toggle('open', open); }

  _makeDraggable() {
    const bar = this.shadow.querySelector('#titlebar');
    let drag = null;
    bar.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      const rect = this.panel.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
      bar.setPointerCapture(event.pointerId);
    });
    bar.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const x = clamp(drag.left + event.clientX - drag.x, 4, innerWidth - this.panel.offsetWidth - 4);
      const y = clamp(drag.top + event.clientY - drag.y, 4, innerHeight - 90);
      this.panel.style.left = `${x}px`; this.panel.style.right = 'auto'; this.panel.style.top = `${y}px`; this.panel.style.transform = 'none';
      this.settings.set('hud.modalX', x); this.settings.set('hud.modalY', y);
    });
    const end = () => { drag = null; };
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
    const hud = this.settings.value.hud;
    if (innerWidth > 700 && Number.isFinite(hud.modalX)) { this.panel.style.left = `${hud.modalX}px`; this.panel.style.right = 'auto'; this.panel.style.transform = 'none'; }
    if (innerWidth > 700 && Number.isFinite(hud.modalY)) { this.panel.style.top = `${hud.modalY}px`; if (Number.isFinite(hud.modalX)) this.panel.style.transform = 'none'; }
    this.panel.style.opacity = String(hud.opacity ?? 0.96);
    this.panel.style.scale = String(hud.scale ?? 1);
    if (hud.panelHidden) this.toggle(false);
  }

  _clampPanel() {
    if (!this.panel.classList.contains('open')) return;
    const rect = this.panel.getBoundingClientRect();
    if (rect.right > innerWidth) { this.panel.style.left = `${Math.max(4, innerWidth - rect.width - 4)}px`; this.panel.style.right = 'auto'; }
    if (rect.bottom > innerHeight) this.panel.style.top = `${Math.max(4, innerHeight - rect.height - 4)}px`;
  }

  _click(event) {
    const button = event.target.closest('button[data-action],button[data-tab],button[data-remap],button[data-add-road],button[data-remove-road]');
    if (!button) return;
    if (button.dataset.tab) { this.tab = button.dataset.tab; this.renderTab(); return; }
    const action = button.dataset.action;
    if (action === 'close') { this.toggle(false); return; }
    if (action === 'ignition') { this.vehicle.toggleIgnition(this.game); this.refreshStatus(); return; }
    if (action === 'cruise') { this.vehicle.toggleCruise(this.game); this.refreshStatus(); return; }
    if (action === 'gearUp') { this.vehicle.requestShift(1); return; }
    if (action === 'gearDown') { this.vehicle.requestShift(-1); return; }
    if (action === 'washer') { this.vehicle.washer(); return; }
    if (action === 'nextWiper') { this.vehicle.cycleWipers(); this.renderTab(); return; }
    if (action === 'windows') { const ok = this.vehicle.setWindows(!this.vehicle.windowOpen); if (!ok) this.vehicle.notify('هذا الموديل لا يحتوي عقدة زجاج منفصلة'); button.textContent = this.vehicle.windowOpen ? 'إغلاق الزجاج' : 'فتح الزجاج'; return; }
    if (action === 'doors') { const ok = this.vehicle.toggleDoors(); this.vehicle.notify(ok ? (this.vehicle.doorsOpen ? 'تم فتح الأبواب' : 'تم إغلاق الأبواب') : 'هذا الموديل لا يحتوي أجزاء أبواب منفصلة في GLB'); this.renderTab(); return; }
    if (action === 'sunroof') { const ok = this.vehicle.toggleSunroof(); this.vehicle.notify(ok ? (this.vehicle.sunroofOpen ? 'تم فتح السقف الشمسي' : 'تم إغلاق السقف الشمسي') : 'هذا الموديل لا يحتوي عقدة سقف شمسي مستقلة'); this.renderTab(); return; }
    if (action === 'hudEdit') { this.tab = 'hud'; this.renderTab(); this.hudEditor.enable(true); return; }
    if (action === 'hudToggle') { this.hudEditor.enable(!this.hudEditor.enabled); this.renderTab(); return; }
    if (action === 'hudHide') { this.hudEditor.hideSelected(); this.renderTab(); return; }
    if (action === 'hudShowAll') { this.hudEditor.showAll(); this.renderTab(); return; }
    if (action === 'clearRoad') { if (confirm('حذف كل عناصر الطريق المضافة لهذا المسار؟')) { for (const kind of ['trafficLights','roundabouts','railCrossings','tolls','parking','landmarks']) this.road.config[kind] = []; this.road._save(); this.renderTab(); } return; }
    if (action === 'exportRoad') { downloadJson(`tekhyat-road-${this.road.route}.json`, this.road.exportConfig()); return; }
    if (action === 'importRoad') {
      const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'application/json,.json';
      picker.addEventListener('change', async () => {
        const file = picker.files?.[0]; if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const keys = ['trafficLights','roundabouts','railCrossings','tolls','parking','landmarks'];
          if (parsed?.version !== 1 || parsed.route !== this.road.route || keys.some((key) => !Array.isArray(parsed[key]))) throw new Error('ملف الطريق أو المسار غير متوافق');
          this.road.config = { ...this.road.config, ...parsed }; this.road._save(); this.vehicle.notify('تم استيراد بيانات الطريق بنجاح'); this.renderTab();
        } catch (error) { this.vehicle.notify(`تعذر استيراد الملف: ${error.message}`); }
      });
      picker.click(); return;
    }
    if (action === 'payToll') { const id = button.dataset.id || this.road.payableToll?.id; this.road.payToll(this.game, id); this.renderTab(); return; }
    if (action === 'beginParking') { this.road.beginParking(this.game, button.dataset.id); return; }
    if (action === 'testHaptic') { const ok = this.controls.haptic(0.7, 0.45, 180); this.vehicle.notify(ok ? 'تم إرسال اهتزاز إلى يد التحكم' : 'لا يوجد جهاز يدعم الاهتزاز متصلاً'); return; }
    if (button.dataset.addRoad) { this.road.addAtCurrent(button.dataset.addRoad, this.game); this.renderTab(); return; }
    if (button.dataset.removeRoad) { const [kind, id] = button.dataset.removeRoad.split('|'); this.road.remove(kind, id); this.renderTab(); return; }
    if (button.dataset.remap) { this.controls.remap(button.dataset.remap); button.textContent = 'اضغط المفتاح الجديد…'; return; }
  }

  _change(event) {
    const setting = event.target.dataset.setting;
    if (setting) {
      const map = { abs: 'abs', tcs: 'tcs', esp: 'esp', manualTransmission: 'manualTransmission' };
      if (map[setting]) this.settings.set(map[setting], event.target.checked);
      if (setting === 'abs') this.vehicle.settings.value.abs = event.target.checked;
      if (setting === 'pedalInvert' || setting === 'invertSteer') this.settings.set(`gamepad.${setting}`, event.target.checked);
      this.renderTab(); return;
    }
    if (event.target.dataset.padButton !== undefined) { this.settings.set(`gamepad.${event.target.dataset.padButton}`, Number(event.target.value)); this.renderTab(); return; }
    if (event.target.dataset.padAction !== undefined) { this.settings.set(`gamepad.actionButtons.${event.target.dataset.padAction}`, Number(event.target.value)); this.renderTab(); return; }
    if (event.target.dataset.gamepadIndex !== undefined) { this.settings.set('gamepad.index', Number(event.target.value)); this.renderTab(); }
    if (event.target.dataset.gamepadAxis !== undefined) this.settings.set('gamepad.steerAxis', Number(event.target.value));
    if (event.target.dataset.pedalAxis !== undefined) this.settings.set(`gamepad.${event.target.dataset.pedalAxis}`, Number(event.target.value));
    if (event.target.dataset.deadzone !== undefined) this.settings.set('gamepad.deadzone', Number(event.target.value));
    if (event.target.dataset.wiper !== undefined) { this.vehicle.setWiperMode(event.target.value); this.renderTab(); }
  }

  _input(event) {
    const range = event.target.dataset.range;
    if (!range) return;
    const value = Number(event.target.value);
    if (range === 'cruiseTarget') this.vehicle.setCruiseTarget(value);
    else if (range === 'speedLimit') this.vehicle.setSpeedLimit(value);
    else if (range.startsWith('seat.')) this.vehicle.setSeat(range.split('.')[1], value);
    else if (range.startsWith('mirror.')) this.vehicle.setMirror(range.split('.')[1], value);
    else if (range === 'hud.opacity') this.settings.set('hud.opacity', value);
    else if (range === 'hud.scale') this.settings.set('hud.scale', value);
    else if (range === 'gamepad.deadzone') this.settings.set('gamepad.deadzone', value);
    const output = event.target.parentElement?.querySelector('output');
    if (output) output.value = `${value}${range === 'speedLimit' || range === 'cruiseTarget' ? ' كم/س' : ''}`;
    if (range === 'hud.opacity') this.panel.style.opacity = String(value);
    if (range === 'hud.scale') this.panel.style.scale = String(value);
  }

  _pointerDown(event) {
    if (event.target.matches('[data-action="clutch"]')) {
      event.preventDefault();
      this.controls.setClutch(1);
      event.target.setPointerCapture?.(event.pointerId);
    }
  }

  renderTab() {
    for (const button of this.shadow.querySelectorAll('.tab')) button.classList.toggle('active', button.dataset.tab === this.tab);
    if (this.tab === 'vehicle') this.content.innerHTML = this._vehicleTab();
    if (this.tab === 'controls') this.content.innerHTML = this._controlsTab();
    if (this.tab === 'road') this.content.innerHTML = this._roadTab();
    if (this.tab === 'hud') this.content.innerHTML = this._hudTab();
    this.refreshStatus();
  }

  _vehicleTab() {
    const s = this.vehicle.status(this.game);
    return `
      <div class="section"><h3>تشغيل المحرك وناقل الحركة</h3>
        <div class="row between"><span class="pill ${s.engine === 'RUNNING' ? 'good' : 'warn'}">${ESC(s.engine)}</span><button class="btn primary" data-action="ignition">${s.engine === 'RUNNING' ? 'إطفاء المحرك · I' : 'تشغيل المحرك · I'}</button></div>
        <div class="row" style="margin-top:9px"><button class="btn" data-action="gearDown">− الغيار · Q</button><b class="pill">الغيار ${s.gear}</b><button class="btn" data-action="gearUp">+ الغيار · E</button><button class="clutch" data-action="clutch">اضغط القابض · Shift</button></div>
        <div class="muted" style="margin-top:7px">القيادة اليدوية: حرّر القابض تدريجياً، واضغطه بالكامل قبل تبديل السرعة.</div>
        ${TOGGLE('manualTransmission','تفعيل ناقل حركة يدوي',s.manual,'يمكن تفعيل التبديل اليدوي للسيارات المتوافقة.')}
      </div>
      <div class="section"><h3>أنظمة السلامة والثبات</h3>
        ${TOGGLE('abs','ABS مانع انغلاق المكابح',s.abs,'مرتبط مباشرة بمعادلة ABS في محرك الفيزياء.')}
        ${TOGGLE('tcs','TCS التحكم في الجر',s.tcs)}
        ${TOGGLE('esp','ESP الثبات الإلكتروني',s.esp)}
      </div>
      <div class="section"><h3>السرعة والقيادة الطويلة</h3>
        <div class="row between"><button class="btn primary" data-action="cruise">${s.cruise ? 'إلغاء مثبت السرعة' : 'تفعيل مثبت السرعة · G'}</button><span class="pill">${s.cruise ? 'نشط' : 'متوقف'}</span></div>
        ${RANGE('cruiseTarget','سرعة التثبيت',this.settings.value.cruiseTarget,30,180,5,' كم/س')}
        ${RANGE('speedLimit','محدد السرعة',this.settings.value.speedLimit,30,220,5,' كم/س')}
      </div>
      <div class="section"><h3>المساحات وبخاخ الزجاج</h3>
        <div class="row between"><label>وضع المساحات</label><select data-wiper>${['OFF','AUTO','INTERMITTENT','LOW','HIGH'].map((v) => `<option ${s.wipers === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="row" style="margin-top:8px"><button class="btn" data-action="washer">بخاخ الزجاج</button><button class="btn" data-action="nextWiper">تغيير الوضع · J</button></div>
        <div class="muted">تم ربط وضع المسح بمؤثر المطر الموجود في اللعبة؛ الإيقاف يخفي حركة ذراع المساحة، والسرعات تغيّر إيقاع المسح.</div>
      </div>
      <div class="section"><h3>وضعية السائق والمرايا</h3>
        ${RANGE('seat.x','المقعد: يمين / يسار',this.settings.value.seat.x,-0.2,0.2,0.01,' م')}
        ${RANGE('seat.y','المقعد: ارتفاع',this.settings.value.seat.y,-0.2,0.2,0.01,' م')}
        ${RANGE('seat.z','المقعد: أمام / خلف',this.settings.value.seat.z,-0.2,0.2,0.01,' م')}
        ${RANGE('mirror.yaw','زاوية المرآة',this.settings.value.mirror.yaw,-0.16,0.16,0.01,'')}
        ${RANGE('mirror.pitch','ميل المرآة',this.settings.value.mirror.pitch,-0.12,0.12,0.01,'')}
        <div class="muted">تعديلات المقعد تعمل في كاميرا المقصورة. زاوية المرآة الداخلية قابلة للضبط.</div>
      </div>
      <div class="section"><h3>النوافذ والأبواب والسقف</h3>
        <div class="row"><button class="btn" data-action="windows">${this.vehicle.windowOpen ? 'إغلاق الزجاج' : 'فتح الزجاج'}</button><button class="btn" data-action="doors" ${s.doors ? '' : 'disabled'}>${s.doorsOpen ? 'إغلاق الأبواب' : 'فتح الأبواب'}</button><button class="btn" data-action="sunroof" ${s.sunroof ? '' : 'disabled'}>${s.sunroofOpen ? 'إغلاق السقف' : 'فتح السقف'}</button></div>
        <div class="muted">${s.doors ? 'تم العثور على أجزاء أبواب قابلة للتحريك.' : 'ملفات GLB الحالية تعرض هيكل body وزجاج glass وعجلات فقط؛ لا توجد عقد أبواب منفصلة.'} ${s.sunroof ? '' : 'لا توجد عقدة sunroof مستقلة في الموديل الحالي.'} فتح الزجاج الحالي يخفي مجموعة glass كاملة، وليس نافذة منفردة.</div>
      </div>`;
  }

  _controlsTab() {
    const names = { steerLeft: 'المقود يسار', steerRight: 'المقود يمين', throttle: 'التسارع', brake: 'الفرامل', handbrake: 'فرامل اليد', clutch: 'القابض', gearUp: 'رفع الغيار', gearDown: 'خفض الغيار', ignition: 'تشغيل المحرك', cruise: 'مثبت السرعة', wipers: 'المساحات', camera: 'تغيير الكاميرا', restart: 'إعادة القيادة', pause: 'إيقاف مؤقت', map: 'الخريطة', mute: 'كتم الصوت', flash: 'الأضواء العالية', hazard: 'أضواء التحذير', radio: 'الراديو', replay: 'إعادة العرض', clip: 'تسجيل مقطع', myhorn: 'البوق', one: 'اختيار 1', two: 'اختيار 2', enter: 'تأكيد / دخول', photo: 'التصوير' };
    const bindings = this.settings.value.controls;
    const pads = this.controls.gamepads();
    const selected = this.settings.value.gamepad;
    return `
      <div class="section"><h3>تخصيص لوحة المفاتيح</h3>
        ${Object.entries(names).map(([key, label]) => `<div class="keyrow"><span>${label}</span><span><code>${ESC((bindings[key] || []).join(' / '))}</code> <button class="iconbtn" data-remap="${key}">تغيير</button></span></div>`).join('')}
        <div class="muted" style="margin-top:8px">يمكنك تعيين مفتاح جديد لكل وظيفة. يتم حفظ الإعدادات محلياً على الجهاز.</div>
      </div>
      <div class="section"><h3>عجلة القيادة ويد التحكم</h3>
        <label class="range-row"><span><b>الجهاز</b><output>${pads.length} متصل</output></span>
          <select data-gamepad-index>${pads.map((pad, index) => `<option value="${index}" ${selected.index === index ? 'selected' : ''}>${index}: ${ESC(pad.id.slice(0, 50))}</option>`).join('') || '<option value="0">لا يوجد جهاز متصل</option>'}</select></label>
        <label class="range-row"><span><b>محور المقود</b><output>${selected.steerAxis}</output></span><select data-gamepad-axis>${Array.from({length: Math.max(2, pads[selected.index]?.axes?.length || 2)}, (_, i) => `<option value="${i}" ${selected.steerAxis === i ? 'selected' : ''}>Axis ${i}</option>`).join('')}</select></label>
        ${RANGE('gamepad.deadzone','منطقة الخمول Deadzone',selected.deadzone,0,0.3,0.01)}
        ${['throttleAxis','brakeAxis','clutchAxis'].map((name) => `<label class="range-row"><span><b>${({throttleAxis:'محور دواسة الوقود',brakeAxis:'محور الفرامل',clutchAxis:'محور القابض'})[name]}</b><output>${selected[name] ?? -1}</output></span><select data-pedal-axis="${name}"><option value="-1" ${(selected[name] ?? -1) < 0 ? 'selected' : ''}>استخدام الزر الافتراضي</option>${Array.from({length: Math.max(2, pads[selected.index]?.axes?.length || 2)}, (_, i) => `<option value="${i}" ${selected[name] === i ? 'selected' : ''}>Axis ${i}</option>`).join('')}</select></label>`).join('')}
        <div class="muted">للعجلة: اختر محور المقود ومحاور الدواسات إذا كانت تظهر كـ Axis، أو اتركها -1 واستخدم أزرار Trigger القياسية.</div>
        ${[['throttleButton','زر التسارع'],['brakeButton','زر الفرامل'],['clutchButton','زر القابض'],['handbrakeButton','زر فرامل اليد']].map(([name,label]) => `<label class="range-row"><span><b>${label}</b><output>${selected[name]}</output></span><select data-pad-button="${name}">${Array.from({length:17},(_,i)=>`<option value="${i}" ${selected[name]===i?'selected':''}>Button ${i}</option>`).join('')}</select></label>`).join('')}
        ${[['gearUp','رفع الغيار'],['gearDown','خفض الغيار'],['ignition','تشغيل المحرك'],['cruise','مثبت السرعة'],['wipers','المساحات']].map(([name,label]) => `<label class="range-row"><span><b>${label}</b><output>${selected.actionButtons?.[name] ?? -1}</output></span><select data-pad-action="${name}"><option value="-1" ${(selected.actionButtons?.[name] ?? -1)<0?'selected':''}>غير معيّن</option>${Array.from({length:17},(_,i)=>`<option value="${i}" ${selected.actionButtons?.[name]===i?'selected':''}>Button ${i}</option>`).join('')}</select></label>`).join('')}
        ${TOGGLE('pedalInvert','عكس اتجاه محاور الدواسات',!!selected.pedalInvert)}
        ${TOGGLE('invertSteer','عكس محور المقود',!!selected.invertSteer)}
        <div class="row" style="margin-top:8px"><button class="btn" data-action="testHaptic">اختبار الاهتزاز</button><span class="pill">Gamepad vibration</span></div>
      </div>
      <div class="section"><h3>Force Feedback</h3>
        <div class="empty">الاهتزاز القياسي متاح عند دعم vibrationActuator. مقاومة عجلة القيادة الحقيقية تتطلب Native addon خاصاً بالجهاز وبرنامج تشغيل متوافقاً؛ لا يوفر Web Gamepad API وحده قوة FFB.</div>
      </div>`;
  }

  _roadTab() {
    const status = this.road.getStatus();
    const labels = { trafficLights: 'إشارات المرور', roundabouts: 'المدارات الدائرية', railCrossings: 'معابر السكك الحديدية', tolls: 'بوابات الرسوم', parking: 'مواقف السيارات', landmarks: 'المعالم الجزائرية' };
    const addLabels = { trafficLights: 'إضافة إشارة هنا', roundabouts: 'إضافة مدار هنا', railCrossings: 'إضافة معبر قطار هنا', tolls: 'إضافة بوابة رسوم هنا', parking: 'إضافة موقف هنا', landmarks: 'إضافة معلم هنا' };
    const eventRows = Object.entries(labels).map(([kind, label]) => {
      const events = this.road.config[kind] || [];
      return `<div class="event"><div class="row between"><strong>${label} · ${events.length}</strong><button class="iconbtn" data-add-road="${kind}">${addLabels[kind]}</button></div>
        ${events.length ? events.map((item) => `<div class="row between" style="margin-top:6px"><span>${ESC(item.title || item.label || item.id)} · ${Math.round(item.s ?? item.startS ?? 0)} م</span><button class="iconbtn" data-remove-road="${kind}|${ESC(item.id)}">حذف</button>${kind === 'tolls' && !this.road.isTollPaid(item.id) ? `<button class="iconbtn" data-action="payToll" data-id="${ESC(item.id)}">دفع ${Math.round(item.amount)} دج</button>` : kind === 'tolls' ? '<span class="pill">مدفوع في هذه الرحلة</span>' : ''}${kind === 'parking' ? `<button class="iconbtn" data-action="beginParking" data-id="${ESC(item.id)}">بدء الوقوف</button>` : ''}</div>`).join('') : '<div class="muted">لا توجد مواقع مسجلة لهذا النوع.</div>'}
      </div>`;
    }).join('');
    return `
      <div class="section"><h3>حالة الطريق · ${ESC(this.road.route)}</h3>
        <div class="road-alert ${ESC(status.tone)}">${ESC(status.message)}</div>
        <div class="muted" style="margin-top:7px">تُضاف عناصر الطريق عند موقع السيارة الحالي. قف عند الموقع المطلوب في المسار ثم اضغط الإضافة، وبعد إنهاء توزيع العناصر صدّر ملف JSON واحفظه ضمن ملفات المشروع.</div>
        ${status.payableToll ? `<button class="btn primary" style="margin-top:8px" data-action="payToll" data-id="${ESC(status.payableToll.id)}">دفع الرسوم الآن · ${Math.round(status.payableToll.amount)} دج</button>` : ''}
      </div>
      <div class="section"><h3>مواقع عناصر الطريق</h3>${eventRows}</div>
      <div class="section"><h3>إدارة بيانات الطريق</h3><div class="row"><button class="btn primary" data-action="exportRoad">تصدير إعدادات الطريق JSON</button><button class="btn" data-action="importRoad">استيراد JSON</button><button class="btn danger" data-action="clearRoad">حذف جميع العناصر</button></div><div class="muted" style="margin-top:7px">المنطق جاهز للإشارات والمدارات والمعابر والرسوم والمواقف والمعالم. لا توجد عناصر افتراضية مفترضة لأن مواقعها لا يمكن تحديدها من دون مراجعة المسار داخل اللعبة.</div></div>`;
  }

  _hudTab() {
    const hud = this.settings.value.hud;
    return `
      <div class="section"><h3>محرر عناصر HUD</h3>
        <div class="row"><button class="btn primary" data-action="hudToggle">${this.hudEditor.enabled ? 'إيقاف وضع التحرير' : 'بدء تحريك عناصر HUD'}</button><button class="btn" data-action="hudHide">إخفاء العنصر المحدد</button><button class="btn" data-action="hudShowAll">إظهار وإعادة ضبط العناصر</button></div>
        <div class="muted" style="margin-top:8px">عند تفعيل التحرير، اسحب الإطارات المنقطة حول عناصر واجهة اللعبة لتغيير مواقعها. يمكن إخفاء العنصر المحدد. تحفظ المواضع محلياً.</div>
      </div>
      <div class="section"><h3>حجم وشفافية لوحة الإضافات</h3>
        ${RANGE('hud.opacity','الشفافية',hud.opacity ?? .96,.35,1,.01)}
        ${RANGE('hud.scale','الحجم',hud.scale ?? 1,.75,1.2,.01,'x')}
      </div>
      <div class="section"><h3>الاستقرار</h3><div class="muted">المحرر يتحكم بعناصر HUD المباشرة داخل #ui ويستثني لوحة الإضافات. ينصح بتجربة الإخفاء في وضع القيادة فقط ثم إعادة الضبط عند الحاجة.</div></div>`;
  }

  refreshStatus() {
    const engine = this.shadow.querySelector('#engineStatus');
    const speed = this.shadow.querySelector('#speedStatus');
    if (!engine || !speed) return;
    const status = this.vehicle.status(this.game);
    engine.textContent = `المحرك: ${status.engine} · ${status.manual ? `غيار ${status.gear}` : 'أوتوماتيك'}`;
    speed.textContent = `${status.speed} كم/س · ${status.rpm} RPM`;
    const tone = status.engine === 'RUNNING' ? 'good' : 'warn';
    speed.className = `pill ${tone}`;
    const road = this.road.getStatus();
    this.fab.textContent = '⚙';
  }

  dispose() {
    clearInterval(this._refreshTimer);
    window.removeEventListener('resize', this._resize);
    window.removeEventListener('keydown', this._escape);
    this.controls.setClutch(0);
    this.host.remove();
  }
}

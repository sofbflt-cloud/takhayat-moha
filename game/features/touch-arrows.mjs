const DIRECTIONS = Object.freeze({ left: 1, right: -1 });
const PREFERENCE_KEY = 'tekhyat.mobile.arrows';

export class TouchArrows {
  constructor(input, doc = globalThis.document) {
    this.input = input;
    this.document = doc;
    this.touch = input.touch || (input.touch = {});
    this.pointers = new Map();
    this.host = null;
    this.buttons = {};
    this.observer = null;
    this.enabled = false;
    this._clear = () => { this.pointers.clear(); this._sync(); };
    this._onVisibilityChange = () => {
      if (this.document.visibilityState === 'hidden') this._clear();
    };
    globalThis.window?.addEventListener('blur', this._clear);
    this.document?.addEventListener('visibilitychange', this._onVisibilityChange);
    this.setEnabled(this._readPreference());
  }

  _readPreference() {
    try { return globalThis.localStorage?.getItem(PREFERENCE_KEY) === '1'; }
    catch { return false; }
  }

  _watchForRoot() {
    if (!this.enabled || this.observer || !this.document?.body || !globalThis.MutationObserver) return;
    this.observer = new MutationObserver(() => {
      if (!this.enabled) return;
      const touchRoot = this.document.getElementById('touch');
      if (touchRoot) this._attach(touchRoot);
    });
    this.observer.observe(this.document.body, { childList: true, subtree: true });
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    try { globalThis.localStorage?.setItem(PREFERENCE_KEY, this.enabled ? '1' : '0'); }
    catch { /* preference storage is optional */ }

    if (!this.enabled) {
      this._clear();
      this.observer?.disconnect();
      this.observer = null;
      this.host?.remove();
      this.host = null;
      this.buttons = {};
      this.touch.steerArrows = 0;
      return false;
    }

    const root = this.document?.getElementById('touch');
    if (root) this._attach(root);
    else this._watchForRoot();
    return true;
  }

  _attach(root) {
    if (!this.enabled || this.host || !root) return;
    this.observer?.disconnect();
    this.observer = null;
    const host = this.document.createElement('div');
    host.className = 'touch-arrows';
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', 'التحكم بالأسهم');

    for (const [name, glyph] of [['left', '◀'], ['right', '▶']]) {
      const button = this.document.createElement('button');
      button.type = 'button';
      button.className = 'touch-arrow touch-arrow-' + name;
      button.textContent = glyph;
      button.setAttribute('aria-label', name === 'left' ? 'انعطاف يسار' : 'انعطاف يمين');
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        this.pointers.set(event.pointerId, DIRECTIONS[name]);
        try { button.setPointerCapture(event.pointerId); } catch { /* pointer capture is optional */ }
        this._sync();
      });
      const release = (event) => {
        if (!this.pointers.has(event.pointerId)) return;
        event.preventDefault();
        event.stopPropagation();
        this.pointers.delete(event.pointerId);
        this._sync();
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
      host.append(button);
      this.buttons[name] = button;
    }

    root.append(host);
    this.host = host;
  }

  _sync() {
    const left = [...this.pointers.values()].includes(DIRECTIONS.left);
    const right = [...this.pointers.values()].includes(DIRECTIONS.right);
    this.touch.steerArrows = left === right ? 0 : (left ? 1 : -1);
    this.buttons.left?.classList.toggle('is-pressed', left);
    this.buttons.right?.classList.toggle('is-pressed', right);
    this.buttons.left?.setAttribute('aria-pressed', String(left));
    this.buttons.right?.setAttribute('aria-pressed', String(right));
  }

  dispose() {
    this.setEnabled(false);
    this.observer?.disconnect();
    this.observer = null;
    globalThis.window?.removeEventListener('blur', this._clear);
    this.document?.removeEventListener('visibilitychange', this._onVisibilityChange);
  }
}

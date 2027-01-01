export class HudEditor {
  constructor(settings, host) {
    this.settings = settings;
    this.host = host;
    this.enabled = false;
    this.selected = null;
    this.style = document.createElement('style');
    this.style.textContent = `.n11-edit-layer{position:fixed;inset:0;z-index:2147481900;pointer-events:none;display:none}.n11-edit-layer.active{display:block}.n11-hud-outline{position:fixed;border:2px dashed #f2b84e;background:#f2b84e12;pointer-events:auto;cursor:move;touch-action:none;box-sizing:border-box}.n11-hud-outline.selected{border:3px solid #44d7f0;background:#44d7f018}`;
    this.host.append(this.style);
    this.layer = document.createElement('div');
    this.layer.className = 'n11-edit-layer';
    this.host.append(this.layer);
    this._resize = () => this.refresh();
    window.addEventListener('resize', this._resize);
    this.drag = null;
  }

  _id(element, index) {
    if (element.dataset.tekhyatHudId) return element.dataset.tekhyatHudId;
    const cls = typeof element.className === 'string' ? element.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('-') : '';
    const id = `${element.tagName.toLowerCase()}-${cls || 'item'}-${index}`.replace(/[^a-z0-9_-]/gi, '-');
    element.dataset.tekhyatHudId = id;
    return id;
  }

  enable(value = !this.enabled) {
    this.enabled = !!value;
    this.layer.classList.toggle('active', this.enabled);
    this.refresh();
  }

  refresh() {
    this.layer.replaceChildren();
    if (!this.enabled) return;
    const root = document.querySelector('#ui');
    if (!root) return;
    Array.from(root.children).forEach((element, index) => {
      if (element.closest('[data-n11-extension]')) return;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (rect.width < 28 || rect.height < 18 || style.display === 'none' || style.visibility === 'hidden') return;
      const id = this._id(element, index);
      const outline = document.createElement('div');
      outline.className = `n11-hud-outline${this.selected === element ? ' selected' : ''}`;
      outline.style.left = `${rect.left}px`;
      outline.style.top = `${rect.top}px`;
      outline.style.width = `${rect.width}px`;
      outline.style.height = `${rect.height}px`;
      outline.title = id;
      outline.addEventListener('pointerdown', (event) => this._startDrag(event, element, outline));
      this.layer.append(outline);
      const saved = this.settings.value.hud.elements?.[id];
      if (saved?.hidden) element.style.visibility = 'hidden';
      if (saved?.x !== undefined || saved?.y !== undefined) element.style.translate = `${Number(saved.x) || 0}px ${Number(saved.y) || 0}px`;
    });
  }

  _startDrag(event, element, outline) {
    if (!this.enabled) return;
    event.preventDefault();
    event.stopPropagation();
    this.selected = element;
    const rect = element.getBoundingClientRect();
    const id = element.dataset.tekhyatHudId;
    const saved = this.settings.value.hud.elements?.[id] || {};
    this.drag = {
      element, outline, id,
      startX: event.clientX, startY: event.clientY,
      baseX: Number(saved.x) || 0, baseY: Number(saved.y) || 0,
      left: rect.left, top: rect.top
    };
    outline.setPointerCapture?.(event.pointerId);
    const move = (e) => {
      if (!this.drag) return;
      const x = this.drag.baseX + e.clientX - this.drag.startX;
      const y = this.drag.baseY + e.clientY - this.drag.startY;
      element.style.translate = `${x}px ${y}px`;
      outline.style.left = `${this.drag.left + e.clientX - this.drag.startX}px`;
      outline.style.top = `${this.drag.top + e.clientY - this.drag.startY}px`;
      this.settings.set(`hud.elements.${id}.x`, x);
      this.settings.set(`hud.elements.${id}.y`, y);
    };
    const end = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      this.drag = null;
      this.refresh();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
  }

  hideSelected() {
    if (!this.selected) return false;
    const id = this.selected.dataset.tekhyatHudId;
    if (!id) return false;
    this.selected.style.visibility = 'hidden';
    this.settings.set(`hud.elements.${id}.hidden`, true);
    this.refresh();
    return true;
  }

  showAll() {
    const root = document.querySelector('#ui');
    if (!root) return;
    for (const element of root.children) {
      const id = element.dataset.tekhyatHudId;
      if (!id) continue;
      element.style.visibility = '';
      element.style.translate = '';
      this.settings.value.hud.elements[id] = { x: 0, y: 0, hidden: false };
    }
    this.settings.save();
    this.refresh();
  }

  dispose() { window.removeEventListener('resize', this._resize); this.layer.remove(); this.style.remove(); }
}

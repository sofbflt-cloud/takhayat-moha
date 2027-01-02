const LOCALE_KEY = 'natiru.locale';
const ARROWS_KEY = 'tekhyat.mobile.arrows';
const WHEEL_KEY = 'tekhyat.mobile.wheel';
const STEERING_MODE_KEY = 'natiru.mobile.steering';
const ROOT = document.documentElement;

function readString(key, fallback) {
  try { return localStorage.getItem(key) || fallback; }
  catch { return fallback; }
}

function readBoolean(key, fallback = false) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}

function writeString(key, value) {
  try { localStorage.setItem(key, value); } catch { /* preference storage is optional */ }
}

function currentLocale() {
  return readString(LOCALE_KEY, 'ar') === 'fr' ? 'fr' : 'ar';
}

function applyLocale(locale) {
  const selected = locale === 'fr' ? 'fr' : 'ar';
  ROOT.dataset.locale = selected;
  ROOT.lang = selected;
  writeString(LOCALE_KEY, selected);
  const applied = window.__tekhyatTextCatalog?.setLocale?.(selected);
  if (applied === false) console.warn('[نطيرو language] requested locale is unavailable:', selected);
  return selected;
}

function currentSteeringMode() {
  const stored = readString(STEERING_MODE_KEY, '');
  if (stored === 'wheel' || stored === 'arrows') return stored;
  // Migrate the previous independent toggles to one exclusive choice.
  return readBoolean(WHEEL_KEY, false) ? 'wheel' : 'arrows';
}

function applySteeringMode(mode) {
  const selected = mode === 'wheel' ? 'wheel' : 'arrows';
  const arrows = selected === 'arrows';
  ROOT.dataset.steeringMode = selected;
  ROOT.dataset.steeringArrows = arrows ? '1' : '0';
  ROOT.dataset.steeringWheel = arrows ? '0' : '1';
  writeString(STEERING_MODE_KEY, selected);
  writeString(ARROWS_KEY, arrows ? '1' : '0');
  writeString(WHEEL_KEY, arrows ? '0' : '1');
  // The original wheel is controlled by CSS; the optional arrow layer follows this mode.
  window.__tekhyatFeatures?.touchArrows?.setEnabled?.(arrows);
  return selected;
}

function makeSettingRow(id, labelArabic, labelFrench, options, readValue, onChange) {
  const row = document.createElement('div');
  row.className = 'setrow tekhyat-control-setting';
  row.id = id;

  const label = document.createElement('div');
  label.className = 'tekh-setting-label';

  const arabicLabel = document.createElement('b');
  arabicLabel.lang = 'ar';
  arabicLabel.dir = 'rtl';
  arabicLabel.textContent = labelArabic;

  const frenchLabel = document.createElement('small');
  frenchLabel.lang = 'fr';
  frenchLabel.textContent = labelFrench;
  label.append(arabicLabel, frenchLabel);

  const chips = document.createElement('div');
  chips.className = 'chips';

  const buttons = options.map((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tekh-setting-option';
    button.dataset.value = String(option.value);
    button.setAttribute('role', 'radio');

    const ar = document.createElement('span');
    ar.lang = 'ar';
    ar.dir = 'rtl';
    ar.textContent = option.ar;

    const fr = document.createElement('small');
    fr.lang = 'fr';
    fr.textContent = option.fr;

    button.append(ar, fr);
    button.addEventListener('click', () => {
      onChange(option.value);
      refresh();
    });
    chips.append(button);
    return button;
  });

  function refresh() {
    const selected = String(readValue());
    for (const button of buttons) {
      const active = button.dataset.value === selected;
      button.classList.toggle('on', active);
      button.setAttribute('aria-checked', String(active));
      button.setAttribute('aria-pressed', String(active));
    }
  }

  row.append(label, chips);
  refresh();
  return row;
}

function mountSettings() {
  const panel = document.getElementById('sets');
  const rows = panel?.querySelector('.setrows');
  if (!rows) return false;

  if (!document.getElementById('tekh-language-setting')) {
    rows.append(makeSettingRow(
      'tekh-language-setting',
      'اللغة',
      'Langue',
      [
        { value: 'ar', ar: 'العربية', fr: 'Arabe' },
        { value: 'fr', ar: 'الفرنسية', fr: 'Français' }
      ],
      currentLocale,
      applyLocale
    ));
  }

  // Remove the old independent show/hide toggles. A single radio choice keeps
  // the wheel and arrows mutually exclusive and avoids overlapping controls.
  document.getElementById('tekh-arrows-setting')?.remove();
  document.getElementById('tekh-wheel-setting')?.remove();

  if (!document.getElementById('tekh-steering-mode-setting')) {
    rows.append(makeSettingRow(
      'tekh-steering-mode-setting',
      'طريقة التوجيه',
      'Direction',
      [
        { value: 'arrows', ar: 'الأسهم', fr: 'Flèches' },
        { value: 'wheel', ar: 'المقود', fr: 'Volant' }
      ],
      currentSteeringMode,
      applySteeringMode
    ));
  }

  return true;
}

const initialLocale = currentLocale();
ROOT.dataset.locale = initialLocale;
ROOT.lang = initialLocale;
applySteeringMode(currentSteeringMode());

const settingsObserver = new MutationObserver(() => {
  if (mountSettings()) settingsObserver.disconnect();
});
settingsObserver.observe(document.documentElement, { childList: true, subtree: true });
mountSettings();

window.__tekhyatLanguage = Object.freeze({
  get locale() { return currentLocale(); },
  setLocale: applyLocale
});

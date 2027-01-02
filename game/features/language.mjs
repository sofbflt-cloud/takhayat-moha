const LOCALE_KEY = 'tekhyat.locale';
const ARROWS_KEY = 'tekhyat.mobile.arrows';
const WHEEL_KEY = 'tekhyat.mobile.wheel';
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
  if (applied === false) console.warn('[TEKHYAT language] requested locale is unavailable:', selected);
  return selected;
}

function applyArrows(enabled) {
  const selected = Boolean(enabled);
  ROOT.dataset.steeringArrows = selected ? '1' : '0';
  writeString(ARROWS_KEY, selected ? '1' : '0');
  window.__tekhyatFeatures?.touchArrows?.setEnabled?.(selected);
  return selected;
}

function applyWheel(enabled) {
  const selected = Boolean(enabled);
  ROOT.dataset.steeringWheel = selected ? '1' : '0';
  writeString(WHEEL_KEY, selected ? '1' : '0');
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

  if (!document.getElementById('tekh-arrows-setting')) {
    rows.append(makeSettingRow(
      'tekh-arrows-setting',
      'أزرار الأسهم',
      'Flèches tactiles',
      [
        { value: '1', ar: 'إظهار', fr: 'Afficher' },
        { value: '0', ar: 'إخفاء', fr: 'Masquer' }
      ],
      () => readBoolean(ARROWS_KEY, false) ? '1' : '0',
      (value) => applyArrows(value === '1')
    ));
  }

  if (!document.getElementById('tekh-wheel-setting')) {
    rows.append(makeSettingRow(
      'tekh-wheel-setting',
      'المقود',
      'Volant tactile',
      [
        { value: '1', ar: 'إظهار', fr: 'Afficher' },
        { value: '0', ar: 'إخفاء', fr: 'Masquer' }
      ],
      () => readBoolean(WHEEL_KEY, false) ? '1' : '0',
      (value) => applyWheel(value === '1')
    ));
  }

  return true;
}

const initialLocale = currentLocale();
ROOT.dataset.locale = initialLocale;
ROOT.lang = initialLocale;
applyArrows(readBoolean(ARROWS_KEY, false));
applyWheel(readBoolean(WHEEL_KEY, false));

const settingsObserver = new MutationObserver(() => {
  if (mountSettings()) settingsObserver.disconnect();
});
settingsObserver.observe(document.documentElement, { childList: true, subtree: true });
mountSettings();

window.__tekhyatLanguage = Object.freeze({
  get locale() { return currentLocale(); },
  setLocale: applyLocale
});

const STORAGE_KEY = 'tekhyat.locale';
const ROOT = document.documentElement;

function readLocale() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'fr' ? 'fr' : 'ar';
  } catch {
    return 'ar';
  }
}

const button = document.createElement('button');
button.id = 'n11-language-toggle';
button.type = 'button';
button.className = 'n11-language-toggle';
button.setAttribute('aria-live', 'polite');

function applyLocale(locale) {
  const selected = locale === 'fr' ? 'fr' : 'ar';
  const applied = window.__tekhyatTextCatalog?.setLocale?.(selected);
  if (applied === false) {
    console.warn('[TEKHYAT language] requested locale is unavailable:', selected);
    return;
  }
  ROOT.dataset.locale = selected;
  ROOT.lang = selected;
  button.textContent = selected === 'ar' ? 'FR' : 'ع';
  button.setAttribute('aria-label', selected === 'ar' ? 'Passer au français' : 'التبديل إلى العربية');
  button.setAttribute('title', selected === 'ar' ? 'Français' : 'العربية');
  try { localStorage.setItem(STORAGE_KEY, selected); } catch { /* preference storage is optional */ }
}

button.addEventListener('click', () => applyLocale(readLocale() === 'ar' ? 'fr' : 'ar'));
document.body.append(button);
applyLocale(readLocale());
window.__tekhyatLanguage = Object.freeze({
  get locale() { return ROOT.dataset.locale || 'ar'; },
  setLocale: applyLocale
});

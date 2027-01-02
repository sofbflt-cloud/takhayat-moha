import { installTextCatalog } from './text-runtime.mjs';

async function loadCatalog(name) {
  const response = await fetch(new URL(`../texts/${name}.json`, import.meta.url));
  if (!response.ok) throw new Error(`Text catalog ${name} failed: ${response.status}`);
  return response.json();
}

try {
  const [arabic, french] = await Promise.all([loadCatalog('ar'), loadCatalog('fr')]);
  const selected = (() => {
    try { return localStorage.getItem('tekhyat.locale') || 'ar'; }
    catch { return 'ar'; }
  })();
  const catalog = await installTextCatalog({
    payload: arabic,
    dictionaries: { fr: french.texts },
    locale: selected
  });
  if (catalog.loaded) {
    window.__tekhyatTextCatalog = catalog;
    console.info('[TEKHYAT texts] bilingual catalogs ready', { entries: catalog.count, locales: catalog.locales });
  }
} catch (error) {
  console.warn('[TEKHYAT texts] bilingual catalog unavailable; source text remains active', error);
}

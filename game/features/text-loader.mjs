import { installTextCatalog } from './text-runtime.mjs';

async function loadCatalog(name) {
  const response = await fetch(new URL('../texts/' + name + '.json', import.meta.url));
  if (!response.ok) throw new Error('Text catalog ' + name + ' failed: ' + response.status);
  return response.json();
}

function readLocale() {
  try { return localStorage.getItem('tekhyat.locale') === 'fr' ? 'fr' : 'ar'; }
  catch { return 'ar'; }
}

// Load translations asynchronously so they never block the game bundle or feature bootstrap.
const textCatalogReady = (async () => {
  try {
    const [arabic, french] = await Promise.all([loadCatalog('ar'), loadCatalog('fr')]);
    const catalog = await installTextCatalog({
      payload: arabic,
      dictionaries: { fr: french.texts },
      locale: readLocale()
    });
    if (catalog.loaded) {
      window.__tekhyatTextCatalog = catalog;
      catalog.setLocale(readLocale());
      console.info('[TEKHYAT texts] bilingual catalogs ready', {
        entries: catalog.count,
        locales: catalog.locales,
        locale: catalog.locale
      });
      window.dispatchEvent(new CustomEvent('tekhyat:text-catalog-ready'));
    }
    return catalog;
  } catch (error) {
    console.warn('[TEKHYAT texts] bilingual catalog unavailable; source text remains active', error);
    return { loaded: false, error };
  }
})();

window.__tekhyatTextReady = textCatalogReady;

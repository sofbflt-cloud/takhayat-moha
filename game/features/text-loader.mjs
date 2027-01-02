import { installTextCatalog } from './text-runtime.mjs';

const catalog = await installTextCatalog();
if (catalog.loaded) {
  window.__tekhyatTextCatalog = catalog;
  console.info('[TEKHYAT texts] external catalog ready', { entries: catalog.count });
}

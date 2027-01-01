/* Android-only bridge. Injected before the bundled game script by MainActivity. */
(() => {
  'use strict';
  const nativeBridge = window.TekhyatAndroid || null;
  window.tekhyatMobile = true;
  window.tekhyatDesktop = Object.freeze({
    quit() {
      if (nativeBridge && typeof nativeBridge.exitApp === 'function') nativeBridge.exitApp();
    },
    copy(text) {
      if (nativeBridge && typeof nativeBridge.copyText === 'function') nativeBridge.copyText(String(text ?? '').slice(0, 400));
      return Promise.resolve(true);
    },
    telegram() {
      if (nativeBridge && typeof nativeBridge.openTelegram === 'function') nativeBridge.openTelegram();
      return Promise.resolve(true);
    },
    fullscreen() { return Promise.resolve(true); }
  });
})();

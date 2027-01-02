/* Android-only bridge. Injected before the bundled game script by MainActivity. */
(() => {
  'use strict';

  const nativeBridge = window.NatiruAndroid || null;
  window.tekhyatMobile = true;

  // Balanced clarity with the game's adaptive quality scaling. Keep explicit ultra/normal choices.
  // Previous versions forced eco; migrate that default once so the image is clearer without disabling adaptation.
  try {
    if (localStorage.getItem('tekhyat.mobile.profile') !== 'balanced-v2') {
      const current = localStorage.getItem('tekhyat.graphics');
      if (current === null || current === 'eco') {
        localStorage.setItem('tekhyat.graphics', 'normal');
      }
      localStorage.setItem('tekhyat.mobile.profile', 'balanced-v2');
    }
  } catch (_) {}

  // The game renderer must own the first context; this bridge must not reserve one.
  // A throwaway context can exhaust low-budget Android WebView/GPU context limits.
  // context budget, and losing a probe context does not release it immediately.
  // Detect API availability without allocating a context; Three.js performs
  // the real capability check when it creates the game's renderer.
  const webgl2ApiAvailable = typeof WebGL2RenderingContext !== 'undefined';
  const capabilities = Object.freeze({
    webgl2: webgl2ApiAvailable,
    webglVersion: webgl2ApiAvailable ? 'WebGL 2 API available; game renderer will validate context' : 'WebGL 2 API unavailable',
    gpuRenderer: 'reported by the game renderer',
    userAgent: navigator.userAgent
  });
  window.__tekhyatMobileCapabilities = capabilities;

  const diagnosticReport = () => [
    'نطيرو mobile compatibility report',
    'WebGL 2: ' + (capabilities.webgl2 ? 'available' : 'not available'),
    'WebGL version: ' + capabilities.webglVersion,
    'GPU renderer: ' + capabilities.gpuRenderer,
    'Engine startup error: ' + (window.__tekhyatEngineStartupError?.message || 'none'),
    'User agent: ' + capabilities.userAgent
  ].join('\n');

  const logNativeError = (source, message) => {
    const detail = source + ': ' + String(message ?? '').slice(0, 1200);
    try {
      if (nativeBridge && typeof nativeBridge.logError === 'function') {
        nativeBridge.logError(detail);
      }
    } catch (_) {}
  };

  const rememberEngineStartupError = (source, error) => {
    const message = String(error?.message || error || 'Unknown startup error').slice(0, 1200);
    const stack = String(error?.stack || '').slice(0, 2400);
    // The main bundle is evaluated before the feature modules. When its
    // constructor fails, __tekhyat is never published; preserve the real cause
    // so the extension loader does not replace it with a generic timeout.
    if (!window.__tekhyat && !window.__tekhyatEngineStartupError) {
      window.__tekhyatEngineStartupError = { source, message, stack };
    }
    logNativeError(source, stack || message);
  };

  window.addEventListener('error', (event) => {
    const source = event.filename || event.target?.src || 'window.error';
    const detail = event.error || event.message || 'Unknown JavaScript error';
    if (!window.__tekhyat && /index-[^/]*\.js(?:$|[?#])/.test(String(source))) {
      rememberEngineStartupError('game bundle error', event.error || event.message);
    } else {
      logNativeError('window.error', detail?.stack || detail);
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (!window.__tekhyat) {
      rememberEngineStartupError('engine startup rejection', event.reason);
    } else {
      logNativeError('unhandledrejection', event.reason?.stack || event.reason || 'Unknown promise rejection');
    }
  });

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

  if (!capabilities.webgl2) {
    logNativeError('WebGL2', 'This device WebView/GPU did not create a WebGL 2 context.');
    document.addEventListener('DOMContentLoaded', () => {
      const overlay = document.createElement('section');
      overlay.setAttribute('role', 'alert');
      overlay.style.cssText = [
        'position:fixed',
        'z-index:2147483647',
        'inset:0',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'padding:24px',
        'background:#10181f',
        'color:#f3efe6',
        'font:16px Arial,sans-serif',
        'direction:rtl',
        'text-align:center'
      ].join(';');

      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(560px,100%);padding:24px;border:1px solid #59636b;border-radius:16px;background:#18232c';

      const title = document.createElement('h1');
      title.textContent = 'الجهاز لا يدعم WebGL 2';
      title.style.cssText = 'margin:0 0 12px;color:#e9b44c;font-size:24px';

      const message = document.createElement('p');
      message.textContent = 'محرك اللعبة الحالي يحتاج إلى WebGL 2. حدّث Android System WebView وGoogle Chrome من المتجر ثم أعد تشغيل الهاتف. إذا استمر التنبيه، فمعالج الرسوميات أو تعريفه لا يوفر WebGL 2 المطلوب لتشغيل هذا المحرك.';
      message.style.cssText = 'line-height:1.8;margin:0 0 18px';

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = 'نسخ تقرير التوافق';
      copy.style.cssText = 'border:0;border-radius:10px;padding:12px 18px;background:#e9b44c;color:#17130a;font-weight:700';
      copy.addEventListener('click', () => {
        try {
          if (nativeBridge && typeof nativeBridge.copyDiagnostics === 'function') {
            nativeBridge.copyDiagnostics();
          } else if (nativeBridge && typeof nativeBridge.copyText === 'function') {
            nativeBridge.copyText(diagnosticReport());
          }
        } catch (_) {}
      });

      panel.append(title, message, copy);
      overlay.append(panel);
      document.body.append(overlay);
    }, { once: true });
  }
})();

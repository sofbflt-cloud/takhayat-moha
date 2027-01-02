/* Android-only bridge. Injected before the bundled game script by MainActivity. */
(() => {
  'use strict';

  const nativeBridge = window.TekhyatAndroid || null;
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

  // Three.js r188 requires WebGL 2. Detect it before the game initializes so
  // unsupported devices receive a useful explanation instead of a blank screen.
  let gl = null;
  let webglVersion = 'unavailable';
  let gpuRenderer = 'unavailable';
  try {
    const probeCanvas = document.createElement('canvas');
    gl = probeCanvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false
    });
    if (gl) {
      webglVersion = gl.getParameter(gl.VERSION) || 'WebGL 2';
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        gpuRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'available';
      } else {
        gpuRenderer = gl.getParameter(gl.RENDERER) || 'available';
      }
      const loseContext = gl.getExtension('WEBGL_lose_context');
      if (loseContext) loseContext.loseContext();
    }
  } catch (error) {
    webglVersion = String(error?.message || error);
  }

  const capabilities = Object.freeze({
    webgl2: Boolean(gl),
    webglVersion,
    gpuRenderer,
    userAgent: navigator.userAgent
  });
  window.__tekhyatMobileCapabilities = capabilities;

  const diagnosticReport = () => [
    'TEKHYAT N11 mobile compatibility report',
    'WebGL 2: ' + (capabilities.webgl2 ? 'available' : 'not available'),
    'WebGL version: ' + capabilities.webglVersion,
    'GPU renderer: ' + capabilities.gpuRenderer,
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

  window.addEventListener('error', (event) => {
    logNativeError('window.error', event.error?.stack || event.message || 'Unknown JavaScript error');
  });
  window.addEventListener('unhandledrejection', (event) => {
    logNativeError('unhandledrejection', event.reason?.stack || event.reason || 'Unknown promise rejection');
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

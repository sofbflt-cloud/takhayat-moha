/* Android WebView bootstrap. Injected after #view exists and before deferred game modules. */
(() => {
  'use strict';

  const nativeBridge = window.TekhyatAndroid || null;
  window.tekhyatMobile = true;

  // Default to the lowest mobile preset. Never overwrite a player's saved choice.
  try {
    if (localStorage.getItem('tekhyat.graphics') === null) {
      localStorage.setItem('tekhyat.graphics', 'eco');
    }
  } catch (_) {}

  // Initialize WebGL 2 ON THE REAL GAME CANVAS.
  // A throwaway probe canvas can consume a scarce GPU context slot on mobile
  // and make Three.js fail when it requests the actual game context.
  const gameCanvas = document.getElementById('view');
  let gl = null;
  let webglVersion = 'unavailable';
  let gpuRenderer = 'unavailable';
  let contextAttributes = null;
  try {
    if (gameCanvas && typeof gameCanvas.getContext === 'function') {
      gl = gameCanvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: true,
        stencil: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false
      });
    }
    if (gl) {
      webglVersion = gl.getParameter(gl.VERSION) || 'WebGL 2';
      contextAttributes = gl.getContextAttributes();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      gpuRenderer = debugInfo
        ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'available')
        : (gl.getParameter(gl.RENDERER) || 'available');
    }
  } catch (error) {
    webglVersion = String(error?.stack || error?.message || error);
  }

  // The native layer injects this script after the canvas exists. Three.js is
  // explicitly passed this same context; it must not open a second GPU context.
  window.__tekhyatWebGL2Context = gl;
  const capabilities = Object.freeze({
    webgl2: Boolean(gl),
    webglVersion,
    gpuRenderer,
    contextAttributes,
    userAgent: navigator.userAgent
  });
  window.__tekhyatMobileCapabilities = capabilities;

  const diagnosticReport = () => [
    'TEKHYAT N11 mobile compatibility report',
    'WebGL 2: ' + (capabilities.webgl2 ? 'available' : 'not available'),
    'WebGL version: ' + capabilities.webglVersion,
    'GPU renderer: ' + capabilities.gpuRenderer,
    'Context attributes: ' + JSON.stringify(capabilities.contextAttributes),
    'User agent: ' + capabilities.userAgent
  ].join('\n');

  const logNativeError = (source, message) => {
    const detail = source + ': ' + String(message ?? '').slice(0, 2400);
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
  window.addEventListener('webglcontextcreationerror', (event) => {
    logNativeError('webglcontextcreationerror', event.statusMessage || 'WebGL context creation failed');
  }, true);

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
    logNativeError('WebGL2', 'The game canvas could not create a WebGL 2 context.');
    const renderCompatibilityError = () => {
      if (document.getElementById('tekhyat-webgl-error')) return;
      const overlay = document.createElement('section');
      overlay.id = 'tekhyat-webgl-error';
      overlay.setAttribute('role', 'alert');
      overlay.style.cssText = [
        'position:fixed','z-index:2147483647','inset:0','display:flex',
        'align-items:center','justify-content:center','padding:24px',
        'background:#10181f','color:#f3efe6','font:16px Arial,sans-serif',
        'direction:rtl','text-align:center'
      ].join(';');
      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(560px,100%);padding:24px;border:1px solid #59636b;border-radius:16px;background:#18232c';
      const title = document.createElement('h1');
      title.textContent = 'هذا الهاتف لا يوفّر WebGL 2';
      title.style.cssText = 'margin:0 0 12px;color:#e9b44c;font-size:24px';
      const message = document.createElement('p');
      message.textContent = 'اللعبة تحتاج إلى WebGL 2 من Android System WebView. حدّث Android System WebView وGoogle Chrome، ثم أعد تشغيل الهاتف. إذا استمر التنبيه فمعالج الرسوميات أو تعريفه غير متوافق مع محرك اللعبة الحالي.';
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
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', renderCompatibilityError, { once: true });
    } else {
      renderCompatibilityError();
    }
  }
})();

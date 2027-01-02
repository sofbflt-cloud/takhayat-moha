const TEXT_ATTRIBUTES = ['aria-label', 'placeholder', 'title', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

export function translateText(value, dictionary = {}) {
  const input = String(value ?? '');
  const key = input.trim();
  if (!key || !Object.prototype.hasOwnProperty.call(dictionary, key)) return input;
  const leading = input.slice(0, input.length - input.trimStart().length);
  const trailing = input.slice(input.trimEnd().length);
  return leading + String(dictionary[key] ?? key) + trailing;
}

export async function installTextCatalog({ url = new URL('../texts/ar.json', import.meta.url), fetcher = globalThis.fetch } = {}) {
  let payload;
  try {
    const response = await fetcher(url);
    if (!response.ok) throw new Error('Text catalog request failed: ' + response.status);
    payload = await response.json();
    if (payload?.version !== 1 || !payload.texts || typeof payload.texts !== 'object' || Array.isArray(payload.texts)) {
      throw new Error('Unsupported text catalog format');
    }
  } catch (error) {
    console.warn('[TEKHYAT texts] external catalog unavailable; source text remains active', error);
    return { loaded: false, count: 0, disconnect() {} };
  }

  const dictionary = payload.texts;
  const observedRoots = new WeakSet();
  const translatedNodes = new WeakMap();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        translateAttribute(record.target, record.attributeName);
      } else if (record.type === 'characterData') {
        translateNode(record.target);
      } else {
        for (const node of record.addedNodes) scan(node);
      }
    }
  });

  function translateAttribute(element, attribute) {
    if (!attribute || (!TEXT_ATTRIBUTES.includes(attribute) && attribute !== 'value')) return;
    if (attribute === 'value' && !['BUTTON', 'INPUT'].includes(element.tagName)) return;
    if (attribute === 'value' && element.tagName === 'INPUT' &&
        !['button', 'submit', 'reset'].includes((element.getAttribute('type') || '').toLowerCase())) return;
    if (!element.hasAttribute(attribute)) return;
    const current = element.getAttribute(attribute) ?? '';
    const next = translateText(current, dictionary);
    if (next !== current) element.setAttribute(attribute, next);
  }

  function translateNode(node) {
    if (node.nodeType !== Node.TEXT_NODE) return;
    const parent = node.parentElement;
    if (parent && SKIP_TAGS.has(parent.tagName)) return;
    const current = node.nodeValue ?? '';
    if (!current.trim() || translatedNodes.get(node) === current) return;
    const next = translateText(current, dictionary);
    if (next !== current) {
      translatedNodes.set(node, next);
      node.nodeValue = next;
    }
  }

  function watchRoot(root) {
    if (!root || observedRoots.has(root)) return;
    observedRoots.add(root);
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TEXT_ATTRIBUTES, 'value', 'type']
    });
    for (const child of root.childNodes ?? []) scan(child);
  }

  function scan(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      translateNode(node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_NODE &&
        node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node;
      if (SKIP_TAGS.has(element.tagName)) return;
      for (const attribute of TEXT_ATTRIBUTES) translateAttribute(element, attribute);
      translateAttribute(element, 'value');
      if (element.shadowRoot) watchRoot(element.shadowRoot);
    }
    for (const child of node.childNodes ?? []) scan(child);
  }

  const canvasPatches = [];
  const canvasPrototypes = [
    globalThis.CanvasRenderingContext2D?.prototype,
    globalThis.OffscreenCanvasRenderingContext2D?.prototype
  ].filter(Boolean);
  for (const prototype of new Set(canvasPrototypes)) {
    for (const method of ['fillText', 'strokeText', 'measureText']) {
      const original = prototype[method];
      if (typeof original !== 'function') continue;
      const wrapped = function(text, ...args) {
        return original.call(this, translateText(text, dictionary), ...args);
      };
      try {
        prototype[method] = wrapped;
        canvasPatches.push({ prototype, method, original, wrapped });
      } catch (error) {
        console.warn('[TEKHYAT texts] Canvas text hook unavailable', method, error);
      }
    }
  }

  const originalAttachShadow = Element.prototype.attachShadow;
  let patched = false;
  try {
    Element.prototype.attachShadow = function(init) {
      const shadow = originalAttachShadow.call(this, init);
      if (init?.mode === 'open') watchRoot(shadow);
      return shadow;
    };
    patched = true;
  } catch (error) {
    console.warn('[TEKHYAT texts] Shadow DOM hook unavailable', error);
  }

  watchRoot(document.documentElement);
  return {
    loaded: true,
    count: Object.keys(dictionary).length,
    disconnect() {
      observer.disconnect();
      for (const patch of canvasPatches) {
        if (patch.prototype[patch.method] === patch.wrapped) patch.prototype[patch.method] = patch.original;
      }
      if (patched && Element.prototype.attachShadow !== originalAttachShadow) {
        Element.prototype.attachShadow = originalAttachShadow;
      }
    }
  };
}

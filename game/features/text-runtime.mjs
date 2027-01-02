const TEXT_ATTRIBUTES = ['aria-label', 'placeholder', 'title', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

export function translateText(value, dictionary = {}) {
  const input = String(value ?? '');
  const key = input.trim();
  if (!key || !Object.prototype.hasOwnProperty.call(dictionary, key)) return input;
  const leading = input.match(/^\\s*/)?.[0] ?? '';
  const trailing = input.match(/\\s*$/)?.[0] ?? '';
  return leading + String(dictionary[key] ?? key) + trailing;
}

export function installCatalogObserver(root, dictionary, observer, translatedNodes = new WeakMap()) {
  if (!root) return;
  const visit = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (parent && SKIP_TAGS.has(parent.tagName)) return;
      const current = node.nodeValue ?? '';
      if (!current.trim() || translatedNodes.get(node) === current) return;
      const next = translateText(current, dictionary);
      if (next !== current) {
        translatedNodes.set(node, next);
        node.nodeValue = next;
      }
      return;
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node;
      if (SKIP_TAGS.has(element.tagName)) return;
      for (const attribute of TEXT_ATTRIBUTES) {
        if (!element.hasAttribute(attribute)) continue;
        const current = element.getAttribute(attribute) ?? '';
        const next = translateText(current, dictionary);
        if (next !== current) element.setAttribute(attribute, next);
      }
      if ((element.tagName === 'BUTTON' || element.tagName === 'INPUT') &&
          ['button', 'submit', 'reset'].includes((element.getAttribute('type') || '').toLowerCase()) &&
          element.hasAttribute('value')) {
        const current = element.getAttribute('value') ?? '';
        const next = translateText(current, dictionary);
        if (next !== current) element.setAttribute('value', next);
      }
      if (element.shadowRoot) observeRoot(element.shadowRoot);
    }
    for (const child of node.childNodes ?? []) visit(child);
  };

  const observeRoot = (target) => {
    if (!target || target.__tekhyatTextObserver) return;
    try { Object.defineProperty(target, '__tekhyatTextObserver', { value: true }); } catch {}
    observer.observe(target, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...TEXT_ATTRIBUTES, 'value', 'type'] });
    visit(target);
  };

  observeRoot(root);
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
  const translatedNodes = new WeakMap();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        const element = record.target;
        const attribute = record.attributeName;
        if (!attribute || !element.hasAttribute(attribute)) continue;
        const current = element.getAttribute(attribute) ?? '';
        const next = translateText(current, dictionary);
        if (next !== current) element.setAttribute(attribute, next);
      } else if (record.type === 'characterData') {
        const node = record.target;
        const current = node.nodeValue ?? '';
        if (translatedNodes.get(node) !== current) {
          const next = translateText(current, dictionary);
          if (next !== current) { translatedNodes.set(node, next); node.nodeValue = next; }
        }
      } else {
        for (const node of record.addedNodes) installTextCatalog._visit?.(node);
      }
    }
  });

  const walkAndWatch = (root) => {
    installCatalogObserver(root, dictionary, observer, translatedNodes);
  };

  // A single observer handles the document and every open Shadow DOM root.
  const visitAdded = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent || !SKIP_TAGS.has(parent.tagName)) {
        const next = translateText(node.nodeValue ?? '', dictionary);
        if (next !== (node.nodeValue ?? '')) { translatedNodes.set(node, next); node.nodeValue = next; }
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node;
    if (SKIP_TAGS.has(element.tagName)) return;
    for (const attribute of TEXT_ATTRIBUTES) {
      const value = element.getAttribute(attribute);
      if (value !== null) {
        const next = translateText(value, dictionary);
        if (next !== value) element.setAttribute(attribute, next);
      }
    }
    if (element.shadowRoot) attachShadowObserver(element.shadowRoot);
    for (const child of element.childNodes) visitAdded(child);
  };

  const attachShadowObserver = (shadowRoot) => {
    observer.observe(shadowRoot, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...TEXT_ATTRIBUTES, 'value', 'type'] });
    for (const child of shadowRoot.childNodes) visitAdded(child);
  };

  const originalAttachShadow = Element.prototype.attachShadow;
  let patched = false;
  try {
    Element.prototype.attachShadow = function(init) {
      const shadow = originalAttachShadow.call(this, init);
      if (init?.mode === 'open') attachShadowObserver(shadow);
      return shadow;
    };
    patched = true;
  } catch (error) {
    console.warn('[TEKHYAT texts] Shadow DOM hook unavailable', error);
  }

  walkAndWatch(document.documentElement);
  return {
    loaded: true,
    count: Object.keys(dictionary).length,
    disconnect() {
      observer.disconnect();
      if (patched && Element.prototype.attachShadow !== originalAttachShadow) {
        Element.prototype.attachShadow = originalAttachShadow;
      }
    }
  };
}

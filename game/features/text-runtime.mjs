const TEXT_ATTRIBUTES = ['aria-label', 'placeholder', 'title', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);

const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

const FRENCH_FALLBACKS = Object.freeze({
  'إعدادات التحكم متاحة من قائمة الإعدادات.': 'Les réglages des commandes sont disponibles dans le menu Paramètres',
  'التحكم بالأسهم': 'Commandes directionnelles',
  'انعطاف يسار': 'Tourner à gauche',
  'انعطاف يمين': 'Tourner à droite',
  'الصغيرة': 'Petite citadine',
  'انتهت مهلة انتظار محرك TEKHYAT N11': 'Le moteur TEKHYAT N11 a dépassé le délai de démarrage',
  'تخياط · الصابلات': 'TEKHYAT · Les Sablettes',
  'تخياط N11': 'TEKHYAT N11',
  'الصابلات! نحبسو على كريمة؟': 'Les Sablettes ! On s’arrête prendre une glace ?',
  'المطار قريب، بصح ما راناش نطيرو': 'L’aéroport est proche, mais on ne décolle pas.',
  'الملعب! نهار الدربي ما تفوتش من هنا': 'Le stade ! C’est le jour du derby, ne passe pas par ici.',
  'باب الواد! شميت ريحة السردين': 'Bab El Oued ! Ça sent la sardine.',
  'بالعقل، هنا كلها دورات': 'Doucement, cette route est pleine de virages.',
  'الرويبة؟ وقيلا فتنا الدار': 'Rouïba ? On a peut-être dépassé la maison.',
  'الجاية قريب ·': 'Bientôt disponible ·',
  'الحميز': 'El Hamiz',
  'برج الكيفان': 'Bordj El Kiffan',
  'بئر مراد رايس': 'Bir Mourad Raïs',
  'الأبيار': 'El Biar',
  'باب الزوار': 'Bab Ezzouar',
  'بني مسوس': 'Beni Messous',
  'الشراقة': 'Chéraga',
  'باب الوادي': 'Bab El Oued',
  'الجزائر': 'Alger',
  'القصبة': 'Casbah',
  'وهران': 'Oran',
  'سيدي الهواري': 'Sidi El Houari',
  'المرسى الكبير': 'Mers El Kébir',
  'بئر الجير': 'Bir El Djir'
});

const LATIN = Object.freeze({
  'ا':'a','أ':'a','إ':'i','آ':'a','ٱ':'a','ء':'','ؤ':'w','ئ':'y',
  'ب':'b','ت':'t','ث':'th','ج':'dj','ح':'h','خ':'kh','د':'d','ذ':'dh',
  'ر':'r','ز':'z','س':'s','ش':'ch','ص':'s','ض':'d','ط':'t','ظ':'dh',
  'ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n',
  'ه':'h','و':'ou','ي':'i','ى':'a','ة':'a','پ':'p','ڤ':'v','گ':'g',
  'چ':'tch','ژ':'j','ڭ':'g','ۆ':'o','ۈ':'u','ە':'e',
  '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9',
  '،':',','؛':';','؟':'?','ـ':''
});

export function transliterateArabic(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g, (character) => LATIN[character] ?? '')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function translateText(value, dictionary = {}, locale = 'ar') {
  const input = String(value ?? '');
  const key = input.trim();
  if (!key) return input;
  const leading = input.slice(0, input.length - input.trimStart().length);
  const trailing = input.slice(input.trimEnd().length);

  if (Object.prototype.hasOwnProperty.call(dictionary, key)) {
    return leading + String(dictionary[key] ?? key) + trailing;
  }

  if (locale === 'fr' && ARABIC_SCRIPT.test(key)) {
    const fallback = FRENCH_FALLBACKS[key] || transliterateArabic(key);
    return leading + fallback + trailing;
  }
  return input;
}

export async function installTextCatalog({
  url = new URL('../texts/ar.json', import.meta.url),
  fetcher = globalThis.fetch,
  payload: suppliedPayload = null,
  dictionaries: extraDictionaries = {},
  locale: requestedLocale = 'ar'
} = {}) {
  let payload = suppliedPayload;
  try {
    if (!payload) {
      const response = await fetcher(url);
      if (!response.ok) throw new Error('Text catalog request failed: ' + response.status);
      payload = await response.json();
    }
    if (payload?.version !== 1 || !payload.texts || typeof payload.texts !== 'object' || Array.isArray(payload.texts)) {
      throw new Error('Unsupported text catalog format');
    }
  } catch (error) {
    console.warn('[TEKHYAT texts] external catalog unavailable; source text remains active', error);
    return { loaded: false, count: 0, setLocale() {}, disconnect() {} };
  }

  const dictionaries = { ar: payload.texts, ...extraDictionaries };
  const availableLocales = Object.keys(dictionaries);
  let currentLocale = Object.prototype.hasOwnProperty.call(dictionaries, requestedLocale) ? requestedLocale : 'ar';
  let dictionary = dictionaries[currentLocale] || dictionaries.ar;
  const observedRoots = new WeakSet();
  const allRoots = new Set();
  const sourceNodes = new WeakMap();
  const appliedNodes = new WeakMap();
  const sourceAttributes = new WeakMap();
  const appliedAttributes = new WeakMap();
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

    let originals = sourceAttributes.get(element);
    if (!originals) { originals = new Map(); sourceAttributes.set(element, originals); }
    let applied = appliedAttributes.get(element);
    if (!applied) { applied = new Map(); appliedAttributes.set(element, applied); }

    const current = element.getAttribute(attribute) ?? '';
    let source = originals.get(attribute);
    const previous = applied.get(attribute);
    if (source === undefined || (previous !== undefined && current !== previous)) {
      source = current;
      originals.set(attribute, source);
    }
    const next = translateText(source, dictionary, currentLocale);
    applied.set(attribute, next);
    if (next !== current) element.setAttribute(attribute, next);
  }

  function translateNode(node) {
    if (node.nodeType !== Node.TEXT_NODE) return;
    const parent = node.parentElement;
    if (parent && SKIP_TAGS.has(parent.tagName)) return;

    const current = node.nodeValue ?? '';
    if (!current.trim()) return;
    let source = sourceNodes.get(node);
    const previous = appliedNodes.get(node);
    if (source === undefined || (previous !== undefined && current !== previous)) {
      source = current;
      sourceNodes.set(node, source);
    }
    const next = translateText(source, dictionary, currentLocale);
    appliedNodes.set(node, next);
    if (next !== current) node.nodeValue = next;
  }

  function watchRoot(root) {
    if (!root || observedRoots.has(root)) return;
    observedRoots.add(root);
    allRoots.add(root);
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
        return original.call(this, translateText(text, dictionary, currentLocale), ...args);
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

  function setLocale(locale) {
    if (!Object.prototype.hasOwnProperty.call(dictionaries, locale)) return false;
    currentLocale = locale;
    dictionary = dictionaries[locale];
    for (const root of allRoots) scan(root);
    return true;
  }

  watchRoot(document.documentElement);
  return {
    loaded: true,
    count: Object.keys(dictionaries.ar || {}).length,
    locales: availableLocales,
    get locale() { return currentLocale; },
    setLocale,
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

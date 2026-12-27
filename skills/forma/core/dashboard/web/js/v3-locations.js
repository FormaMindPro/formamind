// Theme Pack & city location registry for the v3 dashboard shell.
// Classic browser script (attaches window.FORMA_THEME_PACKS and window.FORMA_CITY_LOCATIONS)
// with CommonJS export for Node tests.
// Stores i18n key strings and server-provided localized labels; UI layers resolve via resolveName/resolveDesc.
(function (root) {
  'use strict';

  var STORAGE_KEY = 'forma.v3.cityLocation';
  var DEFAULT_ID = 'ancient';
  var FALLBACK_SRC = '/web/assets/city-atlas-topdown.jpg';
  var FALLBACK_WUXING = '/web/assets/forma-wuxing-map.jpg';

  var byId = Object.create(null);
  var order = [];

  function cloneObj(obj) {
    if (!obj || typeof obj !== 'object') return {};
    var out = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i += 1) {
      var k = keys[i];
      var v = obj[k];
      out[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? cloneObj(v) : v;
    }
    return out;
  }

  function cloneEntry(entry) {
    return {
      id: entry.id,
      version: entry.version,
      layer: entry.layer,
      nameKey: entry.nameKey,
      descKey: entry.descKey,
      name: cloneObj(entry.name),
      desc: cloneObj(entry.desc),
      src: entry.src,
      fallback: entry.fallback,
      aspect: entry.aspect,
      theme: entry.theme,
      css: entry.css,
      assets: cloneObj(entry.assets),
      icons: cloneObj(entry.icons)
    };
  }

  function normalizeCssUrl(id, css) {
    if (css === null || css === false || css === '') return '';
    if (typeof css === 'string') {
      if (css.charAt(0) === '/' || css.indexOf('http://') === 0 || css.indexOf('https://') === 0) {
        return css;
      }
      return '/themes/' + encodeURIComponent(id) + '/' + css.replace(/^\.?\//, '');
    }
    return '';
  }

  function normalizeAssets(entry, fallbackSrc) {
    var assets = {};
    if (entry.assets && typeof entry.assets === 'object') {
      var slots = Object.keys(entry.assets);
      for (var i = 0; i < slots.length; i += 1) {
        var slot = slots[i];
        var val = entry.assets[slot];
        if (typeof val === 'string' && val) {
          assets[slot] = { light: val };
        } else if (val && typeof val === 'object') {
          assets[slot] = cloneObj(val);
        }
      }
    }
    if (!assets.cityMap) {
      assets.cityMap = { light: entry.src || fallbackSrc, fallback: fallbackSrc };
    } else if (!assets.cityMap.light && entry.src) {
      assets.cityMap.light = entry.src;
    }
    if (!assets.wuxingMap) {
      assets.wuxingMap = { light: FALLBACK_WUXING };
    }
    return assets;
  }

  function register(entry) {
    if (!entry || typeof entry.id !== 'string' || !entry.id) {
      throw new Error('Location entry requires a non-empty string id');
    }
    var fallbackSrc = typeof entry.fallback === 'string' && entry.fallback ? entry.fallback : FALLBACK_SRC;
    var assets = normalizeAssets(entry, fallbackSrc);
    var primarySrc = (typeof entry.src === 'string' && entry.src)
      ? entry.src
      : (assets.cityMap && assets.cityMap.light ? assets.cityMap.light : fallbackSrc);

    var normalized = Object.freeze({
      id: entry.id,
      version: typeof entry.version === 'number' ? entry.version : 1,
      layer: typeof entry.layer === 'string' && entry.layer ? entry.layer : 'builtin',
      nameKey: typeof entry.nameKey === 'string' && entry.nameKey ? entry.nameKey : 'v3.loc.' + entry.id + '.name',
      descKey: typeof entry.descKey === 'string' && entry.descKey ? entry.descKey : 'v3.loc.' + entry.id + '.desc',
      name: (entry.name && typeof entry.name === 'object') ? Object.freeze(cloneObj(entry.name)) : Object.freeze({}),
      desc: (entry.desc && typeof entry.desc === 'object') ? Object.freeze(cloneObj(entry.desc)) : Object.freeze({}),
      src: primarySrc,
      fallback: fallbackSrc,
      aspect: typeof entry.aspect === 'string' && entry.aspect ? entry.aspect : '16:9',
      theme: typeof entry.theme === 'string' && entry.theme ? entry.theme : 'light',
      css: entry.css !== undefined ? normalizeCssUrl(entry.id, entry.css) : '/themes/' + encodeURIComponent(entry.id) + '/theme.css',
      assets: Object.freeze(assets),
      icons: (entry.icons && typeof entry.icons === 'object') ? Object.freeze(cloneObj(entry.icons)) : Object.freeze({})
    });
    if (!Object.prototype.hasOwnProperty.call(byId, normalized.id)) {
      order.push(normalized.id);
    }
    byId[normalized.id] = normalized;
    return normalized;
  }

  // Synchronous built-in defaults for instant first paint before /api/v3/themes responds.
  var ancient = register({
    id: 'ancient',
    layer: 'builtin',
    nameKey: 'v3.loc.ancient.name',
    descKey: 'v3.loc.ancient.desc',
    name: { en: 'Ancient City', ru: '\u0414\u0440\u0435\u0432\u043d\u0438\u0439 \u0433\u043e\u0440\u043e\u0434' },
    desc: { en: 'Warm parchment & ancient city atlas', ru: '\u0422\u0451\u043f\u043b\u044b\u0439 \u043f\u0435\u0440\u0433\u0430\u043c\u0435\u043d\u0442 \u0438 \u0430\u0442\u043b\u0430\u0441 \u0434\u0440\u0435\u0432\u043d\u0435\u0433\u043e \u0433\u043e\u0440\u043e\u0434\u0430' },
    src: '/web/assets/city-atlas-widescreen.jpg',
    fallback: FALLBACK_SRC,
    aspect: '16:9',
    theme: 'light',
    css: '/themes/ancient/theme.css',
    assets: {
      cityMap: { light: '/web/assets/city-atlas-widescreen.jpg', fallback: FALLBACK_SRC },
      wuxingMap: { light: FALLBACK_WUXING },
      citizensSheet: { light: '/themes/ancient/assets/citizens-sheet.webp', cols: 6, rows: 5 }
    },
    icons: {}
  });

  var future = register({
    id: 'future',
    layer: 'builtin',
    nameKey: 'v3.loc.future.name',
    descKey: 'v3.loc.future.desc',
    name: { en: 'Future City', ru: '\u0413\u043e\u0440\u043e\u0434 \u0431\u0443\u0434\u0443\u0449\u0435\u0433\u043e' },
    desc: { en: 'Cool architectural blueprint & steel city atlas', ru: '\u0425\u043e\u043b\u043e\u0434\u043d\u044b\u0439 \u0430\u0440\u0445\u0438\u0442\u0435\u043a\u0442\u0443\u0440\u043d\u044b\u0439 \u0447\u0435\u0440\u0442\u0451\u0436 \u0438 \u0441\u0442\u0430\u043b\u044c\u043d\u043e\u0439 \u0430\u0442\u043b\u0430\u0441' },
    src: '/web/assets/city-atlas-future.jpg',
    fallback: FALLBACK_SRC,
    aspect: '16:9',
    theme: 'light',
    css: '/themes/future/theme.css',
    assets: {
      cityMap: { light: '/web/assets/city-atlas-future.jpg', fallback: '/web/assets/city-atlas-widescreen.jpg' },
      wuxingMap: { light: FALLBACK_WUXING },
      citizensSheet: { light: '/themes/future/assets/citizens-sheet.webp', cols: 8, rows: 7 }
    },
    icons: {}
  });

  function has(id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(byId, id);
  }

  function get(id) {
    return has(id) ? byId[id] : byId[DEFAULT_ID];
  }

  function list() {
    return order.map(function (id) { return cloneEntry(byId[id]); });
  }

  function hydrate(payload) {
    if (!payload || typeof payload !== 'object') return list();
    var packs = Array.isArray(payload) ? payload : (Array.isArray(payload.packs) ? payload.packs : []);
    for (var i = 0; i < packs.length; i += 1) {
      var p = packs[i];
      if (!p || typeof p.id !== 'string' || !p.id) continue;
      register(p);
    }
    if (typeof payload.default === 'string' && has(payload.default)) {
      DEFAULT_ID = payload.default;
      registry.DEFAULT_ID = DEFAULT_ID;
    }
    return list();
  }

  function translateFallback(key, fallback) {
    if (typeof root.t === 'function' && key) {
      var res = root.t(key);
      if (res && res !== key) return res;
    }
    return fallback;
  }

  function resolveName(pack, lang) {
    if (!pack) return '';
    var code = (lang === 'ru' || lang === 'en') ? lang : 'en';
    if (pack.name && typeof pack.name === 'object') {
      if (pack.name[code]) return pack.name[code];
      if (pack.name.en) return pack.name.en;
    }
    return translateFallback(pack.nameKey, pack.id || '');
  }

  function resolveDesc(pack, lang) {
    if (!pack) return '';
    var code = (lang === 'ru' || lang === 'en') ? lang : 'en';
    if (pack.desc && typeof pack.desc === 'object') {
      if (pack.desc[code]) return pack.desc[code];
      if (pack.desc.en) return pack.desc.en;
    }
    return translateFallback(pack.descKey, '');
  }

  function pickPack(packOrId) {
    if (packOrId && typeof packOrId === 'object' && packOrId.id) {
      return has(packOrId.id) ? byId[packOrId.id] : packOrId;
    }
    if (typeof packOrId === 'string' && packOrId) {
      return get(packOrId);
    }
    return getActive();
  }

  function asset(slot, themeMode, packOrId) {
    var mode = themeMode === 'dark' ? 'dark' : 'light';
    var pack = pickPack(packOrId);
    var base = byId.ancient || byId[DEFAULT_ID];
    var packSlot = pack && pack.assets ? pack.assets[slot] : null;
    var baseSlot = base && base.assets ? base.assets[slot] : null;

    if (packSlot && typeof packSlot === 'object') {
      if (packSlot[mode]) return packSlot[mode];
      if (packSlot.light) return packSlot.light;
      if (packSlot.fallback) return packSlot.fallback;
    }
    if (baseSlot && typeof baseSlot === 'object') {
      if (baseSlot[mode]) return baseSlot[mode];
      if (baseSlot.light) return baseSlot.light;
      if (baseSlot.fallback) return baseSlot.fallback;
    }
    if (slot === 'wuxingMap') return FALLBACK_WUXING;
    return FALLBACK_SRC;
  }

  function hasExplicitDarkAsset(slot, packOrId) {
    var pack = pickPack(packOrId);
    var packSlot = pack && pack.assets ? pack.assets[slot] : null;
    return !!(packSlot && typeof packSlot === 'object' && packSlot.dark);
  }

  function icon(name, packOrId) {
    if (!name || typeof name !== 'string') return null;
    var pack = pickPack(packOrId);
    if (pack && pack.icons && typeof pack.icons[name] === 'string' && pack.icons[name]) {
      return pack.icons[name];
    }
    return null;
  }

  function citizensSheet(themeMode, packOrId) {
    var mode = themeMode === 'dark' ? 'dark' : 'light';
    var pack = pickPack(packOrId);
    var base = byId.ancient || byId[DEFAULT_ID];
    var packSlot = pack && pack.assets ? pack.assets.citizensSheet : null;
    var baseSlot = base && base.assets ? base.assets.citizensSheet : null;
    var slot = (packSlot && typeof packSlot === 'object' && (packSlot[mode] || packSlot.light || packSlot.fallback))
      ? packSlot
      : ((baseSlot && typeof baseSlot === 'object' && (baseSlot[mode] || baseSlot.light || baseSlot.fallback)) ? baseSlot : null);
    if (!slot) return null;
    var url = slot[mode] || slot.light || slot.fallback || '';
    if (!url || typeof url !== 'string') return null;
    var cols = (typeof slot.cols === 'number' && slot.cols > 0) ? slot.cols : 8;
    var rows = (typeof slot.rows === 'number' && slot.rows > 0) ? slot.rows : 8;
    return { url: url, cols: cols, rows: rows };
  }

  function readStorage() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      return localStorage.getItem(STORAGE_KEY);
    } catch (_err) {
      return null;
    }
  }

  function writeStorage(id) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return false;
      localStorage.setItem(STORAGE_KEY, id);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function getActiveId() {
    var stored = readStorage();
    return has(stored) ? stored : DEFAULT_ID;
  }

  function getActive() {
    return get(getActiveId());
  }

  function setActive(id) {
    var target = has(id) ? id : DEFAULT_ID;
    var loc = byId[target];
    writeStorage(target);
    if (typeof document !== 'undefined' && document && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('forma:location-change', {
        detail: { id: target, location: cloneEntry(loc) }
      }));
    }
    return loc;
  }

  var registry = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_ID: DEFAULT_ID,
    FALLBACK_SRC: FALLBACK_SRC,
    ancient: ancient,
    future: future,
    byId: byId,
    has: has,
    get: get,
    list: list,
    register: register,
    hydrate: hydrate,
    resolveName: resolveName,
    resolveDesc: resolveDesc,
    asset: asset,
    hasExplicitDarkAsset: hasExplicitDarkAsset,
    icon: icon,
    citizensSheet: citizensSheet,
    getActiveId: getActiveId,
    getActive: getActive,
    setActive: setActive
  };

  if (root) {
    root.FORMA_THEME_PACKS = registry;
    root.FORMA_CITY_LOCATIONS = registry;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = registry;
  }
})(typeof window !== 'undefined' ? window : globalThis);

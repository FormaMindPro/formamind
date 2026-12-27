// City location registry for the v3 dashboard shell.
// Classic browser script (attaches window.FORMA_CITY_LOCATIONS) with CommonJS export for Node tests.
// Stores i18n key strings only; UI layers resolve them via t(loc.nameKey) after i18n initialization.
(function (root) {
  'use strict';

  var STORAGE_KEY = 'forma.v3.cityLocation';
  var DEFAULT_ID = 'ancient';
  var FALLBACK_SRC = 'web/assets/city-atlas-topdown.jpg';

  var byId = Object.create(null);
  var order = [];

  function cloneEntry(entry) {
    return {
      id: entry.id,
      nameKey: entry.nameKey,
      descKey: entry.descKey,
      src: entry.src,
      fallback: entry.fallback,
      aspect: entry.aspect,
      theme: entry.theme
    };
  }

  function register(entry) {
    if (!entry || typeof entry.id !== 'string' || !entry.id) {
      throw new Error('Location entry requires a non-empty string id');
    }
    if (typeof entry.src !== 'string' || !entry.src) {
      throw new Error('Location entry requires a non-empty string src');
    }
    var normalized = Object.freeze({
      id: entry.id,
      nameKey: typeof entry.nameKey === 'string' && entry.nameKey ? entry.nameKey : 'v3.loc.' + entry.id + '.name',
      descKey: typeof entry.descKey === 'string' && entry.descKey ? entry.descKey : 'v3.loc.' + entry.id + '.desc',
      src: entry.src,
      fallback: typeof entry.fallback === 'string' && entry.fallback ? entry.fallback : FALLBACK_SRC,
      aspect: typeof entry.aspect === 'string' && entry.aspect ? entry.aspect : '16:9',
      theme: typeof entry.theme === 'string' && entry.theme ? entry.theme : 'light'
    });
    if (!Object.prototype.hasOwnProperty.call(byId, normalized.id)) {
      order.push(normalized.id);
    }
    byId[normalized.id] = normalized;
    return normalized;
  }

  var ancient = register({
    id: 'ancient',
    nameKey: 'v3.loc.ancient.name',
    descKey: 'v3.loc.ancient.desc',
    src: 'web/assets/city-atlas-widescreen.jpg',
    fallback: FALLBACK_SRC,
    aspect: '16:9',
    theme: 'light'
  });

  var future = register({
    id: 'future',
    nameKey: 'v3.loc.future.name',
    descKey: 'v3.loc.future.desc',
    src: 'web/assets/city-atlas-future.jpg',
    fallback: FALLBACK_SRC,
    aspect: '16:9',
    theme: 'light'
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
    getActiveId: getActiveId,
    getActive: getActive,
    setActive: setActive
  };

  if (root) {
    root.FORMA_CITY_LOCATIONS = registry;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = registry;
  }
})(typeof window !== 'undefined' ? window : globalThis);

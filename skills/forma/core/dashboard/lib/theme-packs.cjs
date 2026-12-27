'use strict';
/**
 * Theme Packs loader and safe asset resolver (.forma/dashboard/lib/theme-packs.cjs).
 *
 * Scans two layers in order:
 *   1. Built-in: <dashboardRoot>/web/themes/<id>/pack.json  (layer: 'builtin')
 *   2. Project:  <projectRoot>/project/dashboard/themes/<id>/pack.json (layer: 'project')
 *
 * Project packs can add new locations or override built-in packs by id.
 * Relative asset/css paths inside pack.json (anything not starting with '/', 'http://', 'https://')
 * resolve to '/themes/<id>/<relPath>'.
 *
 * Pure dependency-free Node.js CJS, strict ASCII (Prohibition 19),
 * zero project-specific traces (Prohibition 16).
 */

const fs = require('fs');
const path = require('path');
const guards = require('./http-guards.cjs');

const PACK_ID_RE = /^[a-z0-9_-]+$/i;
const DEFAULT_PACK_ID = 'ancient';

function isSafePackId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 64 && PACK_ID_RE.test(id);
}

function isAbsoluteOrHttpUrl(val) {
  const s = String(val || '').trim();
  return s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://');
}

function normalizeRelUrlPath(packId, val) {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed || isAbsoluteOrHttpUrl(trimmed)) return trimmed;
  const cleaned = trimmed.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
  return '/themes/' + encodeURIComponent(packId) + '/' + cleaned;
}

function resolveAssetsUrls(packId, assets) {
  if (!assets || typeof assets !== 'object' || Array.isArray(assets)) return {};
  const out = {};
  for (const [key, entry] of Object.entries(assets)) {
    if (typeof entry === 'string') {
      out[key] = normalizeRelUrlPath(packId, entry);
    } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const sub = {};
      for (const [variant, url] of Object.entries(entry)) {
        sub[variant] = typeof url === 'string' ? normalizeRelUrlPath(packId, url) : url;
      }
      out[key] = sub;
    } else {
      out[key] = entry;
    }
  }
  return out;
}

function readPackDir(layerRoot, layerName) {
  const results = [];
  if (!layerRoot) return results;
  let entries;
  try {
    entries = fs.readdirSync(layerRoot, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dirId = entry.name;
    if (!isSafePackId(dirId)) continue;
    const packDir = path.join(layerRoot, dirId);
    const manifestPath = path.join(packDir, 'pack.json');
    if (!guards.pathUnder(layerRoot, manifestPath)) continue;
    let raw;
    try {
      raw = fs.readFileSync(manifestPath, 'utf8');
    } catch {
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
    const id = isSafePackId(parsed.id) ? parsed.id : dirId;
    const normalized = {
      id,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      name: parsed.name && typeof parsed.name === 'object' ? parsed.name : { en: id },
      desc: parsed.desc && typeof parsed.desc === 'object' ? parsed.desc : { en: '' },
      layer: layerName,
      aspect: typeof parsed.aspect === 'string' ? parsed.aspect : '16:9',
      css: typeof parsed.css === 'string' ? normalizeRelUrlPath(id, parsed.css) : null,
      assets: resolveAssetsUrls(id, parsed.assets),
      icons: resolveAssetsUrls(id, parsed.icons),
      styleDna: typeof parsed.styleDna === 'string' ? parsed.styleDna : '',
    };
    if (parsed.slots && typeof parsed.slots === 'object' && !Array.isArray(parsed.slots)) {
      normalized.slots = parsed.slots;
    }
    results.push(normalized);
  }
  return results;
}

/**
 * Load all available theme packs from built-in and project layers.
 * Project packs override built-in packs with the same id.
 *
 * @param {string} dashboardRoot Path to .forma/dashboard
 * @param {string} [projectRoot] Path to workspace root
 * @returns {{ default: string, packs: Array<object> }}
 */
function loadThemePacks(dashboardRoot, projectRoot) {
  const builtinRoot = dashboardRoot ? path.join(dashboardRoot, 'web', 'themes') : null;
  const projectThemesRoot = projectRoot ? path.join(projectRoot, 'project', 'dashboard', 'themes') : null;

  const byId = new Map();
  for (const pack of readPackDir(builtinRoot, 'builtin')) {
    byId.set(pack.id, pack);
  }
  for (const pack of readPackDir(projectThemesRoot, 'project')) {
    byId.set(pack.id, pack);
  }

  const packs = Array.from(byId.values()).sort((a, b) => {
    if (a.id === DEFAULT_PACK_ID) return -1;
    if (b.id === DEFAULT_PACK_ID) return 1;
    if (a.layer !== b.layer) return a.layer === 'builtin' ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  const def = byId.has(DEFAULT_PACK_ID)
    ? DEFAULT_PACK_ID
    : (packs.length > 0 ? packs[0].id : DEFAULT_PACK_ID);

  return { default: def, packs };
}

/**
 * Safely resolve a theme pack asset file path, checking project layer first then built-in.
 * Rejects path traversal, null bytes, absolute paths, and invalid packIds.
 *
 * @param {string} dashboardRoot
 * @param {string} projectRoot
 * @param {string} packId
 * @param {string} relPath
 * @returns {{ ok: true, filePath: string, layer: string, packId: string } | { ok: false, status: number, error: string }}
 */
function resolveThemeAssetFile(dashboardRoot, projectRoot, packId, relPath) {
  if (!isSafePackId(packId)) {
    return { ok: false, status: 400, error: 'invalid theme pack id' };
  }
  if (typeof relPath !== 'string' || !relPath) {
    return { ok: false, status: 400, error: 'missing asset path' };
  }
  if (relPath.includes('\0')) {
    return { ok: false, status: 400, error: 'bad asset path' };
  }
  const normalizedRel = relPath.replace(/\\/g, '/');
  if (path.isAbsolute(normalizedRel) || normalizedRel.startsWith('/') || /^[a-zA-Z]:/.test(normalizedRel)) {
    return { ok: false, status: 403, error: 'forbidden' };
  }
  const segments = normalizedRel.split('/');
  if (segments.some((s) => s === '..')) {
    return { ok: false, status: 403, error: 'forbidden' };
  }

  const layers = [];
  if (projectRoot) {
    layers.push({ layer: 'project', base: path.resolve(projectRoot, 'project', 'dashboard', 'themes', packId) });
  }
  if (dashboardRoot) {
    layers.push({ layer: 'builtin', base: path.resolve(dashboardRoot, 'web', 'themes', packId) });
  }

  for (const { layer, base } of layers) {
    const candidate = path.resolve(base, normalizedRel);
    if (!guards.pathUnder(base, candidate)) {
      return { ok: false, status: 403, error: 'forbidden' };
    }
    try {
      const stat = fs.statSync(candidate);
      if (stat.isFile()) {
        return { ok: true, filePath: candidate, layer, packId };
      }
    } catch {
      // Try next layer.
    }
  }

  return { ok: false, status: 404, error: 'not found' };
}

module.exports = {
  DEFAULT_PACK_ID,
  isSafePackId,
  loadThemePacks,
  resolveThemeAssetFile,
};

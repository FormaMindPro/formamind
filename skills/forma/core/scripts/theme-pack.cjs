#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ID_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/;

function detectRoot(args) {
  const idx = args.indexOf('--root');
  if (idx !== -1 && args[idx + 1]) {
    return path.resolve(args[idx + 1]);
  }
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, '.forma'))) {
    return cwd;
  }
  return path.resolve(__dirname, '..', '..');
}

function getSchemaPath(root) {
  const candidates = [
    path.join(root, '.forma', 'dashboard', 'web', 'themes', 'pack.schema.json'),
    path.join(__dirname, '..', 'dashboard', 'web', 'themes', 'pack.schema.json')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function loadSchema(root) {
  const schemaPath = getSchemaPath(root);
  if (!fs.existsSync(schemaPath)) {
    throw new Error('Schema file not found: ' + schemaPath);
  }
  return JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
}

function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

function isSafeRelativePath(p) {
  if (typeof p !== 'string' || p.length === 0) return false;
  if (path.isAbsolute(p)) return false;
  if (p.includes('\\')) return false;
  const segments = p.split('/');
  if (segments.some((s) => s === '..')) return false;
  const normalized = path.posix.normalize(p);
  if (normalized.startsWith('..') || normalized.startsWith('/')) return false;
  return true;
}

function readPackSummaries(dir, source) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return results;
  }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const packDir = path.join(dir, ent.name);
    const packJsonPath = path.join(packDir, 'pack.json');
    if (!fs.existsSync(packJsonPath)) continue;
    let nameEn = ent.name;
    let nameRu = '';
    let valid = true;
    try {
      const data = JSON.parse(fs.readFileSync(packJsonPath, 'utf8'));
      if (data.name && typeof data.name === 'object') {
        nameEn = data.name.en || ent.name;
        nameRu = data.name.ru || '';
      } else if (typeof data.name === 'string') {
        nameEn = data.name;
      }
    } catch (_) {
      valid = false;
    }
    results.push({
      id: ent.name,
      source,
      nameEn,
      nameRu,
      valid,
      path: packDir
    });
  }
  return results;
}

function cmdList(root, asJson) {
  const builtinDir = path.join(root, '.forma', 'dashboard', 'web', 'themes');
  const projectDir = path.join(root, 'project', 'dashboard', 'themes');
  const list = [
    ...readPackSummaries(builtinDir, 'builtin'),
    ...readPackSummaries(projectDir, 'project')
  ];
  if (asJson) {
    console.log(JSON.stringify(list, null, 2));
    return 0;
  }
  if (list.length === 0) {
    console.log('No theme packs found.');
    return 0;
  }
  console.log('ID | SOURCE | NAME (EN) | STATUS');
  console.log('---|--------|-----------|-------');
  for (const item of list) {
    console.log([
      item.id,
      item.source,
      item.nameEn,
      item.valid ? 'ok' : 'invalid-json'
    ].join(' | '));
  }
  return 0;
}

function cmdListSlots(root, asJson) {
  const schema = loadSchema(root);
  const slots = Array.isArray(schema.slots) ? schema.slots : [];
  if (asJson) {
    console.log(JSON.stringify(schema, null, 2));
    return 0;
  }
  console.log('SLOT | ASPECT | FORMAT | REQUIRED | DEFAULT PATH');
  console.log('-----|--------|--------|----------|-------------');
  for (const s of slots) {
    console.log([
      s.key,
      s.aspectRatio,
      s.format,
      s.required ? 'yes' : 'no',
      s.defaultPath
    ].join(' | '));
  }
  return 0;
}

function buildPromptsTemplate(id, nameEn, style, schema) {
  const styleDna = style && style.trim()
    ? style.trim()
    : 'Cohesive architectural illustration, crisp silhouette, clean palette, consistent lighting, no text, no watermark';
  const slots = {};
  for (const s of (schema.slots || [])) {
    slots[s.key] = {
      aspectRatio: s.aspectRatio,
      format: s.format,
      required: Boolean(s.required),
      outputPath: s.defaultPath,
      prompt: [
        nameEn + ' (' + id + ') - ' + s.key + '.',
        'Style DNA: ' + styleDna + '.',
        s.promptGuidance
      ].join(' ')
    };
  }
  return {
    packVersion: schema.packVersion || 1,
    id,
    styleDna,
    negativePrompt: 'text, labels, captions, logos, watermarks, UI overlays, blurry, low contrast',
    slots
  };
}

function buildThemeCss(id) {
  return [
    '/* Theme pack: ' + id + ' */',
    '[data-theme-pack="' + id + '"] {',
    '  --tp-accent: #4f46e5;',
    '  --tp-accent-soft: rgba(79, 70, 229, 0.14);',
    '  --tp-surface: #ffffff;',
    '  --tp-surface-muted: #f4f5f7;',
    '  --tp-ink: #111827;',
    '}',
    '',
    '[data-theme-pack="' + id + '"][data-color-scheme="dark"] {',
    '  --tp-accent: #818cf8;',
    '  --tp-accent-soft: rgba(129, 140, 248, 0.2);',
    '  --tp-surface: #0f172a;',
    '  --tp-surface-muted: #1e293b;',
    '  --tp-ink: #f8fafc;',
    '}',
    ''
  ].join('\n');
}

function cmdCreate(root, args) {
  const id = getArgValue(args, '--create');
  if (!id || !ID_RE.test(id)) {
    console.error('FAIL: Invalid pack id "' + (id || '') + '". Expected pattern ' + ID_RE.source);
    return 1;
  }
  const force = args.includes('--force');
  const nameEn = getArgValue(args, '--name-en') || id;
  const nameRu = getArgValue(args, '--name-ru') || nameEn;
  const style = getArgValue(args, '--style') || '';

  const schema = loadSchema(root);
  const packDir = path.join(root, 'project', 'dashboard', 'themes', id);
  if (fs.existsSync(packDir) && !force) {
    console.error('FAIL: Theme pack already exists: ' + packDir + ' (use --force to overwrite)');
    return 1;
  }

  fs.mkdirSync(path.join(packDir, 'assets', 'icons'), { recursive: true });

  const packManifest = {
    packVersion: schema.packVersion || 1,
    id,
    name: {
      en: nameEn,
      ru: nameRu
    },
    css: 'theme.css',
    assets: {
      cityMap: {
        light: 'assets/city-map.jpg',
        dark: 'assets/city-map-dark.jpg'
      },
      wuxingMap: {
        light: 'assets/wuxing-map.jpg',
        dark: 'assets/wuxing-map-dark.jpg'
      },
      icons: {
        spec: 'assets/icons/spec.svg',
        kit: 'assets/icons/kit.svg',
        core: 'assets/icons/core.svg',
        intent: 'assets/icons/intent.svg',
        run: 'assets/icons/run.svg'
      },
      citizensSheet: {
        light: 'assets/citizens-sheet.webp',
        cols: 8,
        rows: 8
      }
    }
  };

  const prompts = buildPromptsTemplate(id, nameEn, style, schema);
  const css = buildThemeCss(id);

  fs.writeFileSync(path.join(packDir, 'pack.json'), JSON.stringify(packManifest, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(packDir, 'prompts.json'), JSON.stringify(prompts, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(packDir, 'theme.css'), css, 'utf8');

  console.log('PASS: Created theme pack scaffold at ' + packDir);
  return 0;
}

function resolvePackDir(root, id) {
  const projectDir = path.join(root, 'project', 'dashboard', 'themes', id);
  if (fs.existsSync(projectDir)) return projectDir;
  const builtinDir = path.join(root, '.forma', 'dashboard', 'web', 'themes', id);
  if (fs.existsSync(builtinDir)) return builtinDir;
  return projectDir;
}

function collectAssetPaths(obj, prefix, out) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const fullKey = prefix ? prefix + '.' + key : key;
    if (typeof val === 'string') {
      out.push({ key: fullKey, relPath: val });
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      collectAssetPaths(val, fullKey, out);
    }
  }
}

function cmdValidate(root, id) {
  const errors = [];
  if (!id || !ID_RE.test(id)) {
    errors.push('Invalid pack id "' + (id || '') + '" (expected ' + ID_RE.source + ')');
  }
  const packDir = resolvePackDir(root, id || '');
  const packJsonPath = path.join(packDir, 'pack.json');

  if (!fs.existsSync(packDir)) {
    errors.push('Pack directory not found: ' + packDir);
  } else if (!fs.existsSync(packJsonPath)) {
    errors.push('Missing pack.json: ' + packJsonPath);
  } else {
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(packJsonPath, 'utf8'));
    } catch (err) {
      errors.push('Invalid JSON in pack.json: ' + err.message);
      manifest = null;
    }

    if (manifest && typeof manifest === 'object') {
      const schema = loadSchema(root);
      const requiredFields = Array.isArray(schema.requiredFields)
        ? schema.requiredFields
        : ['id', 'name', 'assets'];
      for (const field of requiredFields) {
        if (manifest[field] === undefined || manifest[field] === null || manifest[field] === '') {
          errors.push('Missing required field: ' + field);
        }
      }
      if (manifest.id !== undefined && !ID_RE.test(String(manifest.id))) {
        errors.push('Field "id" does not match pattern ' + ID_RE.source + ': ' + manifest.id);
      }
      if (manifest.css !== undefined) {
        if (!isSafeRelativePath(manifest.css)) {
          errors.push('Unsafe css path: ' + manifest.css);
        } else if (!fs.existsSync(path.join(packDir, manifest.css))) {
          errors.push('Declared css file not found: ' + manifest.css);
        }
      }
      if (manifest.assets && typeof manifest.assets === 'object') {
        const assetEntries = [];
        collectAssetPaths(manifest.assets, '', assetEntries);
        for (const entry of assetEntries) {
          if (!isSafeRelativePath(entry.relPath)) {
            errors.push('Unsafe path traversal or absolute path for asset "' + entry.key + '": ' + entry.relPath);
          } else {
            const fullPath = path.join(packDir, entry.relPath);
            if (!fs.existsSync(fullPath)) {
              errors.push('Declared asset missing for "' + entry.key + '": ' + entry.relPath);
            }
          }
        }
      } else if (manifest.assets !== undefined) {
        errors.push('Field "assets" must be an object');
      }
    }
  }

  if (errors.length > 0) {
    console.log('FAIL: theme-pack validate "' + (id || '') + '"');
    for (const e of errors) {
      console.log('  - ' + e);
    }
    return 1;
  }

  console.log('PASS: theme-pack validate "' + id + '" (' + packDir + ')');
  return 0;
}

function printUsage() {
  console.log([
    'Usage: node .forma/scripts/theme-pack.cjs [options]',
    '  --root <dir>              Workspace root directory',
    '  --list [--json]           List built-in and project theme packs',
    '  --list-slots [--json]     List canonical visual slots from pack.schema.json',
    '  --create <id>             Create scaffold in project/dashboard/themes/<id>/',
    '    --name-en <text>        English display name',
    '    --name-ru <text>        Russian display name',
    '    --style <text>          Style DNA description for prompts.json',
    '    --force                 Overwrite existing pack directory',
    '  --validate <id>           Validate pack.json, paths, and declared files'
  ].join('\n'));
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    return 0;
  }
  const root = detectRoot(args);
  const asJson = args.includes('--json');

  if (args.includes('--list-slots')) {
    return cmdListSlots(root, asJson);
  }
  if (args.includes('--list')) {
    return cmdList(root, asJson);
  }
  if (args.includes('--create')) {
    return cmdCreate(root, args);
  }
  if (args.includes('--validate')) {
    const id = getArgValue(args, '--validate');
    return cmdValidate(root, id);
  }

  printUsage();
  return 1;
}

try {
  process.exitCode = main();
} catch (err) {
  console.error('ERROR: ' + (err && err.message ? err.message : String(err)));
  process.exitCode = 1;
}

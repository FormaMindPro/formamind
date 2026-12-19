'use strict';

// Clean zones - prohibition 16 (AGENTS.md §5): the law, adapters, roles, scripts, hooks, skills, manual, dashboard,
// the README/docs/templates/skills of the protocol source. Layer 4 files - .claude/project-layer.txt.
// ISO timestamps with a "T" - a format, not a date. One truth: both the `engine-impersonal` check and the
// check-clean-zone.sh hook (`sync-engines --file`) call scanCleanFile.
// Finding labels come from the core dictionary: English key in code, ru value as data.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
// Installed layout first (.claude/scripts/checks/support -> .forma/i18n); the protocol source keeps it in core/i18n
// (tests load this file in place).
const i18n = require([path.resolve(__dirname, '../../../../.forma/i18n/index.cjs'), path.resolve(__dirname, '../../../../../core/i18n/index.cjs')].find((p) => fs.existsSync(p)));
const msg = (code, params) => i18n.message(code, params, 'ru');

const NATIVE_BIN_NAME = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const NATIVE_SCRUB_TIMEOUT_MS = 5000;

function findNativeBinary(root) {
  if (process.env.FORMA_DISABLE_NATIVE === '1' || !root) return null;
  const candidate = path.join(root, '.forma', 'bin', NATIVE_BIN_NAME);
  try {
    return fs.statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function tryNativeCleanZone(abs, rel, root) {
  const binPath = findNativeBinary(root);
  if (!binPath) return null;
  try {
    const r = spawnSync(binPath, ['scrub', '--mode', 'clean-zone', '--file', abs, '--root', root], {
      cwd: root,
      encoding: 'utf8',
      timeout: NATIVE_SCRUB_TIMEOUT_MS,
      windowsHide: true,
    });
    if (!r || r.error || (r.status !== 0 && r.status !== 1) || !r.stdout) return null;
    const parsed = JSON.parse(String(r.stdout).trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.findings)) {
      return null;
    }
    return parsed.findings
      .filter((f) => f && f.kind !== 'non_ascii_cyrillic')
      .map((f) => msg('clean-zone.project_trace', { rel, line: f.line || 0, found: f.preview || f.kind || 'trace' }));
  } catch {
    return null;
  }
}

const CLEAN_ROOTS = ['AGENTS.md', '.claude/agents', '.claude/rules', '.claude/scripts', '.claude/hooks',
  '.claude/skills', '.forma/manual', '.forma/dashboard', '.forma/living/dictionary',
  '.forma/protocol/docs', '.forma/protocol/templates', '.forma/protocol/skills',
  '.agents/rules', '.agents/plugins', '.agents/scripts', '.agents/hooks', '.agents/tests',
  '.zcode/rules', '.zcode/agents', '.zcode/scripts', '.zcode/tests',
  '.qoder/engine/agents', '.qoder/engine/hooks', '.qoder/engine/scripts', '.qoder/engine/qoder-8.md',
  '.qoder/tests', '.qoder/commands',
  // DeepSeek Harness: the zone ships without file hooks and without a zonal MCP; its `.dsh/agents`
  // mirror is generated (gen-roles from .claude/agents) and stays out of the scan. The installer-laid
  // plugin package `.dsh/plugins/forma-dashboard` is release material - its source is the protocol
  // mirror scanned above - so it is a clean root. The live host bundle `.dsh/forma-mind` stays
  // outside: it is the project's own plugin, not protocol material. The package trees themselves
  // (zone copies and protocol mirrors, every engine) are exempt from the trace scan in inCleanZone:
  // app code and test fixtures carry sample dates and card ids by design, not project traces.
  '.dsh/rules', '.dsh/scripts', '.dsh/tests', '.dsh/skills', '.dsh/forma-adapter.cjs', '.dsh/verify-profile.cjs',
  '.dsh/plugins/forma-dashboard'];
const CLEAN_SKIP = new Set(['.cache', 'node_modules', 'graphify-out', 'data']);
// Assembled from parts, so the check does not find itself. The human-decision phrase is a Cyrillic
// scan pattern, held as \u escapes (ASCII file by construction).
const CLEAN_RX = new RegExp(['card-(?!00[1-9]\\b|099\\b)\\d{3,}\\b', '\u0440\u0435\u0448\u0435' + '\u043d\u0438\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430', '\u0440\u0430\u0441\u043f\u043e\u0440\u044f\u0436\u0435' + '\u043d\u0438\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430', 'iam' + 'forma\\.pro', '\\b20' + '\\d{2}-\\d{2}-\\d{2}(?![T\\d])',
  '`(?=[0-9a-f]*\\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}`'].join('|'), 'i');
// The address pattern stands apart: a reserved example domain (RFC 2606, RFC 6761) is a test
// placeholder, not a project trace, and the fixtures name `example.com` and its neighbours by design.
const EMAIL_RX = /[\w.+-]+@(?:[\w-]+\.)+[a-z]{2,}\b/gi;
const RESERVED_EXAMPLE_DOMAINS = ['example.com', 'example.org', 'example.net', 'example.invalid'];

/** True for an address on a reserved example domain (a subdomain of one counts too). */
function isReservedExample(value) {
  const domain = String(value || '').split('@').pop().toLowerCase().replace(/\.$/, '');
  return RESERVED_EXAMPLE_DOMAINS.some((d) => domain === d || domain.endsWith('.' + d));
}

/** The first address on the line that is not a reserved example (RFC 2606, RFC 6761). */
function firstRealEmail(line) {
  for (const m of line.matchAll(EMAIL_RX)) if (!isReservedExample(m[0])) return m;
  return null;
}

/** The project's files that hold a project trace by design (layer 4): the lines of .claude/project-layer.txt. */
function cleanOwn(root) {
  const layerFile = path.join(root, '.claude', 'project-layer.txt');
  return new Set(fs.existsSync(layerFile)
    ? fs.readFileSync(layerFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    : []);
}

/** A layer 4 entry - the path to a file or a directory; a directory covers everything inside. */
function isOwn(rel, own) {
  if (own.has(rel)) return true;
  for (const o of own) if (rel === o || rel.startsWith(o + '/')) return true;
  return false;
}

/** `rel` - a path from the root with "/". Outside the clean zones or in layer 4 - `false` (not checked). */
function inCleanZone(rel, own) {
  if (isOwn(rel, own) || !/\.(md|cjs|js|mjs|sh|py|html)$/.test(rel)) return false;
  if (/(^|\/)plugins\/forma-dashboard\//.test(rel)) return false;
  if (rel.split('/').some((p) => CLEAN_SKIP.has(p) || (p.startsWith('.') && !['.claude', '.forma', '.agents', '.zcode', '.qoder', '.dsh'].includes(p)))) return false;
  if (/^protocol\/README[^/]*\.md$/.test(rel)) return true;
  return CLEAN_ROOTS.some((r) => rel === r || rel.startsWith(r + '/'));
}

/** Project traces in the text of file `rel`: a `path:number: ...` line. Plus a project resource in a role's `tools:`. */
function scanCleanFile(rel, text) {
  const problems = [];
  text.split(/\r?\n/).forEach((l, i) => {
    const m = l.match(CLEAN_RX) || firstRealEmail(l);
    if (m) problems.push(msg('clean-zone.project_trace', { rel, line: i + 1, found: m[0] }));
    // A project resource in a role's permissions: `--site <domain>` or an MCP server with a domain in the name.
    if (/^tools:/.test(l) && rel.includes('/agents/')) {
      for (const t of l.matchAll(/--site\s+[\w-]+(\.[\w-]+)+|mcp__[\w-]*-(pro|ru|com|org|net|io|site|online)__/gi)) {
        problems.push(msg('clean-zone.tools_resource', { rel, line: i + 1, found: t[0] }));
      }
    }
  });
  return problems;
}

/** The files of a directory walk, project-relative; the service and hidden directories are skipped. */
function collectFiles(abs, rel, out) {
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const r = rel + '/' + e.name;
    if (e.isDirectory()) {
      if (CLEAN_SKIP.has(e.name) || e.name.startsWith('.')) continue;
      collectFiles(path.join(abs, e.name), r, out);
    } else if (e.isFile()) {
      out.push(r);
    }
  }
}

/** CLI: `node clean-zone.cjs [path ...]` - project traces in the clean zones (default: every root). */
function cli(argv) {
  const root = path.resolve(__dirname, '../../../..');
  const own = cleanOwn(root);
  const targets = argv.length ? argv : CLEAN_ROOTS;
  const files = [];
  let missing = 0;
  for (const target of targets) {
    const abs = path.resolve(root, target);
    const rel = path.relative(root, abs).split(path.sep).join('/');
    if (!fs.existsSync(abs)) { console.log('clean-zone: not found: ' + rel); missing += 1; continue; }
    if (fs.statSync(abs).isDirectory()) collectFiles(abs, rel, files);
    else files.push(rel);
  }
  const scoped = files.filter((r) => inCleanZone(r, own));
  const useNativeSingle = scoped.length === 1 && Boolean(findNativeBinary(root));
  const problems = scoped.flatMap((r) => {
    const abs = path.join(root, r);
    if (useNativeSingle) {
      const nativeFindings = tryNativeCleanZone(abs, r, root);
      if (nativeFindings !== null) return nativeFindings;
    }
    return scanCleanFile(r, fs.readFileSync(abs, 'utf8'));
  });
  for (const p of problems) console.log(p);
  console.log('clean-zone: ' + problems.length + ' finding(s)');
  process.exit(missing || problems.length ? 1 : 0);
}

if (require.main === module) cli(process.argv.slice(2));

module.exports = { CLEAN_ROOTS, CLEAN_SKIP, cleanOwn, isOwn, inCleanZone, scanCleanFile, isReservedExample, findNativeBinary, tryNativeCleanZone };

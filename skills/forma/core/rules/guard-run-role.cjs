'use strict';

/**
 * guard-run-role.cjs - a task may enter execution only under a named, existing Run role.
 *
 * The gate of the handover to `Run` (AGENTS.md section 2, section 6): the card's `## Kit` zone
 * must carry a `Role:` unit naming a role profile that exists in a role catalog
 * (`<zone>/agents/run/<role>.md`, the plugin catalog, or a `project/extensions` agents/run tree).
 * A missing, placeholder (`<...>`, `none`, a dash, `unknown`) or profile-less Role is a deny -
 * checked before any write by `card-move.cjs --to run` and before any spawn by
 * `dispatch-node.cjs --node Run`. The short routes without `Run` (`route-0`, `route-4`) and an
 * explicit `--allow-no-role` (a named mechanical exception) are the only exemptions.
 *
 *   require('./guard-run-role.cjs') -> { checkRunRole, extractRole, parseRoleValue,
 *     isPlaceholderRole, defaultRoleDirs, findRoleFile, stripFrontmatter,
 *     labelsFromText, EXEMPT_ROUTES }
 *
 *   node guard-run-role.cjs --card <path> [--root <dir>] [--allow-no-role]
 * Exit codes: 0 - allowed; 1 - denied (the reason on stderr); 2 - bad usage / unreadable card.
 * Read-only: no write, no network, no engine paths beyond the catalog convention.
 * ASCII only (prohibition 19): the Russian labels are written as unicode escapes.
 */

const fs = require('fs');
const path = require('path');

const EXEMPT_ROUTES = ['route-0', 'route-4'];
// Legacy routes that explicitly route production work into Run (override epic-level exemption).
const RUN_PRODUCTION_ROUTES = ['route-2', 'route-5', 'route-6', 'route-7', 'route-9'];
// Non-Epic-7 lanes where the `run:` stage is executed by the epic's own owner (not a Run worker profile).
const EXEMPT_EPICS = [1, 2, 3, 4, 5, 6, 8, 9, 10];
// The Russian labels, as escapes (prohibition 19): Role, and the Kit zone heading.
const ROLE_RU = '\u0420\u043e\u043b\u044c';
const KIT_RU = '\u0421\u043d\u0430\u0440\u044f\u0436\u0435\u043d\u0438\u0435';
const EM_DASH = '\u2014';
const EN_DASH = '\u2013';
const MIDDLE_DOT = '\u00b7';
const PLACEHOLDERS = new Set(['', 'none', 'unknown', 'null', 'n/a', 'na', 'tbd', '-', '--', '...', '\u2026', EM_DASH, EN_DASH]);

/** Extract the numeric 1..10 epic number from frontmatter `epic:` or an explicit epic string/number. */
function epicNumberFromText(text, explicitEpic) {
  if (typeof explicitEpic === 'number' && explicitEpic >= 1 && explicitEpic <= 10) return explicitEpic;
  const raw = explicitEpic != null
    ? String(explicitEpic).trim()
    : ((/^\s*epic\s*:\s*"?([^"\n]*)"?\s*$/m.exec(String(text || '')) || [])[1] || '').trim();
  if (!raw) return null;
  const m = /^(\d+)(?:\b|\.)/.exec(raw);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 10 ? n : null;
}

/** Is the value an empty/placeholder Role - no name was ever given. */
function isPlaceholderRole(value) {
  const v = String(value == null ? '' : value).trim().replace(/^[`"']+|[`"']+$/g, '');
  if (!v || v.startsWith('<') || v.includes('<')) return true;
  return PLACEHOLDERS.has(v.toLowerCase());
}

/** The route/goal labels of a card frontmatter: the `labels: [...]` row, quotes stripped. */
function labelsFromText(text) {
  const src = String(text || '');
  const bracket = /^\s*labels\s*:\s*\[([^\]\n]*)\]/m.exec(src);
  if (bracket) {
    const out = [];
    const re = /"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+)/g;
    let m;
    while ((m = re.exec(bracket[1])) !== null) out.push(m[1] || m[2] || m[3]);
    return out;
  }
  const bare = /^\s*labels\s*:\s*(.+)$/m.exec(src);
  if (!bare) return [];
  return bare[1].split(/[\s,]+/).map((s) => s.replace(/^[`"']|[`"']$/g, '')).filter(Boolean);
}

/** The `## Kit` zone body (English, Russian or anchored heading); null when the zone is absent. */
function kitZoneText(text) {
  const lines = String(text || '').split(/\r?\n/);
  const at = lines.findIndex((l) => /^##\s+/.test(l)
    && (/^##\s+Kit\b/i.test(l) || l.includes(KIT_RU) || /k:\s*zone\.kit\b/.test(l)));
  if (at < 0) return null;
  const endIdx = lines.findIndex((l, i) => i > at && /^##\s+/.test(l));
  const end = endIdx < 0 ? lines.length : endIdx;
  return lines.slice(at + 1, end).join('\n');
}

/** The frontmatter stripped from a role profile body (a leading `---` block). */
function stripFrontmatter(md) {
  const s = String(md || '');
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(s);
  return m ? s.slice(m[0].length) : s;
}

/**
 * One raw Role value -> { role } or a named failure.
 * A backticked claim wins (`` `run-x` (path) ``); otherwise the value runs to the first
 * separator (a parenthetical note, a middle-dot unit separator, a pipe, a spaced dash).
 */
function parseRoleValue(raw) {
  const value = String(raw == null ? '' : raw).trim();
  if (!value) return { role: null, placeholder: true, raw: value };
  const tick = /`([^`]+)`/.exec(value);
  let candidate;
  if (tick) {
    candidate = tick[1].trim();
  } else {
    candidate = value
      .split(new RegExp('\\s+\\([^)]*\\)'))[0]
      .split(new RegExp('\\s+' + MIDDLE_DOT + '\\s*'))[0]
      .split(/\s+\|\s*/)[0]
      .split(new RegExp('\\s+' + EM_DASH + '\\s*'))[0]
      .split(new RegExp('\\s+' + EN_DASH + '\\s*'))[0]
      .trim().split(/\s+/)[0] || '';
  }
  candidate = candidate.trim().replace(/^[`"']+|[`"']+$/g, '').replace(/[,;.:]+$/, '');
  if (isPlaceholderRole(candidate)) return { role: null, placeholder: true, raw: value, candidate };
  if (candidate.includes('/') || candidate.includes('\\')) {
    candidate = candidate.replace(/\\/g, '/').split('/').pop() || '';
  }
  if (/\.md$/i.test(candidate)) candidate = candidate.slice(0, -3);
  if (!candidate || candidate.includes('..') || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(candidate)) {
    return { role: null, invalid: true, raw: value, candidate };
  }
  return { role: candidate, raw: value };
}

/** The raw value of the Role unit on one line, or null. Bullet, bold, table and inline forms. */
function roleLineValue(line) {
  const clean = String(line || '').replace(/<!--[\s\S]*?-->/g, '');
  if (/^\s*\|/.test(clean)) {
    const cells = clean.split('|').map((c) => c.trim().replace(/^\*\*|\*\*$/g, '').replace(/`/g, ''));
    for (let i = 1; i < cells.length - 1; i++) {
      if (new RegExp('^(' + 'Role|' + ROLE_RU + ')$', 'i').test(cells[i])) return cells[i + 1];
    }
    return null;
  }
  const re = new RegExp('(^|\\s+' + MIDDLE_DOT + '\\s*|\\|\\s*)'
    + '(?:[-*+]\\s*)?(?:\\*\\*)?(Role|' + ROLE_RU + ')(?:\\*\\*)?\\s*:\\s*(?:\\*\\*)?\\s*(.*)$', 'i');
  const m = re.exec(clean);
  return m ? m[3] : null;
}

/**
 * The Role unit of a card (or of a prospective Kit body): { role, raw } on a usable value,
 * { role: null, missing | placeholder | invalid, raw } otherwise.
 * `kitText`, when given, is searched instead of the card's `## Kit` zone.
 */
function extractRole(text, kitText) {
  const source = kitText != null ? String(kitText) : (kitZoneText(text) || String(text || ''));
  for (const line of source.split(/\r?\n/)) {
    const raw = roleLineValue(line);
    if (raw == null) continue;
    const parsed = parseRoleValue(raw);
    return { ...parsed, found: true };
  }
  return { role: null, missing: true, raw: '' };
}

function isDir(abs) {
  try { return fs.statSync(abs).isDirectory(); } catch { return false; }
}

/**
 * The role catalog directories under `root` that exist: the well-known engine zones, every
 * top-level dot-zone's `agents/run`, the plugin catalog, and `project/extensions` (one and
 * two levels of `<layer>/<engine>/agents/run`, the same walk the board's kit-role-delta uses).
 */
function defaultRoleDirs(root) {
  if (!root) return [];
  const rootAbs = path.resolve(root);
  const dirs = new Set();
  const add = (rel) => { const abs = path.join(rootAbs, rel); if (isDir(abs)) dirs.add(abs); };
  const ext = path.join(rootAbs, 'project', 'extensions');
  let level1 = [];
  try { level1 = fs.readdirSync(ext, { withFileTypes: true }); } catch { level1 = []; }
  for (const d1 of level1) {
    if (!d1.isDirectory()) continue;
    add(path.join('project', 'extensions', d1.name, 'agents', 'run'));
    let level2 = [];
    try { level2 = fs.readdirSync(path.join(ext, d1.name), { withFileTypes: true }); } catch { level2 = []; }
    for (const d2 of level2) {
      if (d2.isDirectory()) add(path.join('project', 'extensions', d1.name, d2.name, 'agents', 'run'));
    }
  }
  add(path.join('.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run'));
  for (const rel of [
    path.join('.claude', 'agents', 'run'),
    path.join('.zcode', 'agents', 'run'),
    path.join('.dsh', 'agents', 'run'),
    path.join('.agents', 'agents', 'run'),
    path.join('.agents', 'plugins', 'forma', 'agents', 'run'),
    path.join('.agents', 'plugins', 'forma', 'agents'),
    path.join('.codex', 'agents', 'run'),
    path.join('.gemini', 'agents', 'run'),
    path.join('.qoder', 'agents', 'run'),
  ]) add(rel);
  let top = [];
  try { top = fs.readdirSync(rootAbs, { withFileTypes: true }); } catch { top = []; }
  for (const e of top) {
    if (e.isDirectory() && e.name.startsWith('.')) add(path.join(e.name, 'agents', 'run'));
  }
  return [...dirs];
}

function resolveRoleDirs(root, roleDirs) {
  if (Array.isArray(roleDirs)) {
    const base = root ? path.resolve(root) : process.cwd();
    return roleDirs.map((d) => (path.isAbsolute(String(d)) ? String(d) : path.join(base, String(d))));
  }
  return defaultRoleDirs(root);
}

/** The profile file `<role>.md` in any of the catalog dirs, or null. */
function findRoleFile(role, dirs) {
  if (!role) return null;
  for (const dir of dirs || []) {
    const file = path.join(dir, role + '.md');
    try { if (fs.statSync(file).isFile()) return file; } catch { /* next catalog */ }
  }
  return null;
}

/**
 * The Run-role gate.
 *   checkRunRole({ root, cardText, labels, roleName, roleDirs, kitText, allowNoRole })
 *     -> { decision: 'allow' | 'deny', role, rolePath, exempt, reason }
 * `roleName`, when given (even empty), replaces the parsed unit; `labels` replaces the
 * frontmatter parse; `roleDirs` replaces the catalog derived from `root`.
 */
function checkRunRole({ root, cardText, labels, epic, roleName, roleDirs, kitText, allowNoRole } = {}) {
  const parsedLabels = Array.isArray(labels) && labels.length ? labels : labelsFromText(cardText || '');
  const epicNum = epicNumberFromText(cardText || '', epic);
  const parsed = roleName !== undefined ? parseRoleValue(roleName) : extractRole(cardText, kitText);
  const dirs = resolveRoleDirs(root, roleDirs);
  const rolePath = parsed.role ? findRoleFile(parsed.role, dirs) : null;

  if (allowNoRole) {
    return {
      decision: 'allow', role: parsed.role || null, rolePath, exempt: 'allow-no-role',
      reason: 'allowed without a Role by the explicit --allow-no-role exception',
    };
  }
  const exemptRoute = parsedLabels.find((l) => EXEMPT_ROUTES.includes(l)) || null;
  if (exemptRoute) {
    return {
      decision: 'allow', role: parsed.role || null, rolePath, exempt: exemptRoute,
      reason: 'allowed without a Run Role: ' + exemptRoute + ' is a short/mechanical route without Run',
    };
  }
  const hasRunProdRoute = parsedLabels.some((l) => RUN_PRODUCTION_ROUTES.includes(l));
  if (epicNum !== null && EXEMPT_EPICS.includes(epicNum) && !hasRunProdRoute) {
    return {
      decision: 'allow', role: parsed.role || null, rolePath, exempt: 'epic-' + epicNum,
      reason: 'allowed without a Run Role: Epic ' + epicNum + ' executes under its own epic owner rather than run:run (boards.json)',
    };
  }
  if (!parsed.role) {
    let why;
    if (parsed.missing) {
      why = 'no Role unit was found in ## Kit';
    } else if (parsed.placeholder) {
      why = 'the Role unit in ## Kit is empty or a placeholder (' + JSON.stringify(parsed.raw || '') + ')';
    } else {
      why = 'the Role unit in ## Kit (' + JSON.stringify(parsed.raw || '') + ') is not a role name';
    }
    return {
      decision: 'deny', role: null, rolePath: null, exempt: null,
      reason: 'Run is refused - a task cannot enter Run without a valid Role in ## Kit: ' + why
        + '; expected: a Role profile name (for example `run-<kind>`) whose <role>.md exists in a role catalog'
        + ' - Kit names the role, or passes --allow-no-role for a named mechanical exception',
    };
  }
  if (!dirs.length) {
    return {
      decision: 'deny', role: parsed.role, rolePath: null, exempt: null,
      reason: 'Run is refused - a task cannot enter Run without a valid Role in ## Kit: role "'
        + parsed.role + '" cannot be verified, no role catalog directory exists under '
        + (root ? path.resolve(root) : '(no root given)') + '; expected: a catalog such as '
        + '.claude/agents/run/ holding ' + parsed.role + '.md',
    };
  }
  if (!rolePath) {
    return {
      decision: 'deny', role: parsed.role, rolePath: null, exempt: null,
      reason: 'Run is refused - a task cannot enter Run without a valid Role in ## Kit: role "'
        + parsed.role + '" has no profile ' + parsed.role + '.md in any role catalog (' + dirs.join(', ')
        + '); expected: an existing role profile, or a corrected Role unit',
    };
  }
  return {
    decision: 'allow', role: parsed.role, rolePath, exempt: null,
    reason: 'valid Role "' + parsed.role + '" (' + rolePath + ')',
  };
}

module.exports = {
  EXEMPT_ROUTES,
  RUN_PRODUCTION_ROUTES,
  EXEMPT_EPICS,
  epicNumberFromText,
  isPlaceholderRole,
  labelsFromText,
  kitZoneText,
  stripFrontmatter,
  parseRoleValue,
  extractRole,
  defaultRoleDirs,
  findRoleFile,
  checkRunRole,
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const at = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  if (args.includes('--help')) {
    console.log('usage: node guard-run-role.cjs --card <path> [--root <dir>] [--allow-no-role]');
    process.exit(0);
  }
  const card = at('--card');
  if (!card || args.some((a) => a.startsWith('--') && !['--card', '--root', '--allow-no-role'].includes(a))) {
    console.error('usage: node guard-run-role.cjs --card <path> [--root <dir>] [--allow-no-role]');
    process.exit(2);
  }
  let cardText;
  try {
    cardText = fs.readFileSync(path.resolve(card), 'utf8');
  } catch (e) {
    console.error('guard-run-role: the card is unreadable: ' + card + ' (' + e.message + ')');
    process.exit(2);
  }
  const res = checkRunRole({
    root: at('--root') ? path.resolve(at('--root')) : process.cwd(),
    cardText,
    allowNoRole: args.includes('--allow-no-role'),
  });
  if (res.decision === 'deny') {
    console.error(res.reason);
    process.exit(1);
  }
  console.log('ok: ' + res.reason);
  process.exit(0);
}

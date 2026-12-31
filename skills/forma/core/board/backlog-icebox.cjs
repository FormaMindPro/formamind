#!/usr/bin/env node
'use strict';

/**
 * backlog-icebox - cold archive manager for stale backlog cards.
 *
 * Scans .devtool/features/ for backlog cards lagging behind maxCardId by >= staleGap,
 * tags them with the "icebox" label in frontmatter, writes an index snapshot to
 * project/ops/icebox/icebox-index.json, and supports restoring cards back to active backlog.
 *
 * CLI:
 *   node .forma/board/backlog-icebox.cjs --scan [--stale-gap <N>] [--root <dir>] [--json]
 *   node .forma/board/backlog-icebox.cjs --freeze [--stale-gap <N>] [--root <dir>] [--dry-run] [--json]
 *   node .forma/board/backlog-icebox.cjs --restore <cardCode> [--root <dir>] [--json]
 *   node .forma/board/backlog-icebox.cjs --self-test
 *
 * Pure Node.js, strict 7-bit ASCII (prohibition 19), zero project traces (prohibition 16).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DEFAULT_STALE_GAP = 50;
const FRONTMATTER_RE = /^(---\r?\n)([\s\S]*?)(\r?\n---)/;

function normalizeCardCode(card) {
  const s = String(card || '').trim();
  if (!s) return null;
  const numOnly = /^(?:card-)?(\d+)$/i.exec(s);
  if (numOnly) return 'card-' + numOnly[1].padStart(3, '0');
  const slugged = /^(card-\d+)(?:-.+)?(?:\.md)?$/i.exec(s);
  if (slugged) return 'card-' + slugged[1].slice(5).padStart(3, '0');
  return null;
}

function cardNumberFromName(name) {
  const m = /^card-(\d+)/i.exec(String(name || ''));
  return m ? Number(m[1]) : null;
}

function parseField(text, key) {
  const fm = FRONTMATTER_RE.exec(String(text || ''));
  const scope = fm ? fm[2] : String(text || '');
  const m = scope.match(new RegExp('^' + key + ':\\s*(.*)$', 'm'));
  if (!m) return null;
  const v = m[1].trim().replace(/^["']|["']$/g, '');
  return v === 'null' ? null : v;
}

function parseLabels(text) {
  const fm = FRONTMATTER_RE.exec(String(text || ''));
  const scope = fm ? fm[2] : String(text || '');
  const inline = scope.match(/^labels:\s*\[([^\]]*)\]/m);
  if (inline) {
    return inline[1]
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  const block = scope.match(/^labels:\s*\r?\n((?:[ \t]+-[ \t]+.+\r?\n?)*)/m);
  if (block) {
    return block[1]
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*-\s*/, '').trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  return [];
}

function parseTitle(text, fallbackName) {
  const m = String(text || '').match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : fallbackName.replace(/\.md$/, '');
}

function listCardFiles(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && /^card-\d+.*\.md$/i.test(e.name))
      .map((e) => e.name)
      .sort();
  } catch {
    return [];
  }
}

function computeMaxCardId(root) {
  const featDir = path.join(root, '.devtool', 'features');
  const doneDir = path.join(featDir, 'done');
  let maxId = 0;
  for (const dir of [featDir, doneDir]) {
    for (const name of listCardFiles(dir)) {
      const n = cardNumberFromName(name);
      if (n !== null && n > maxId) maxId = n;
    }
  }
  return maxId;
}

function scanStaleBacklog(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const staleGap = Number.isFinite(Number(opts.staleGap)) && Number(opts.staleGap) >= 0
    ? Number(opts.staleGap)
    : DEFAULT_STALE_GAP;
  const featDir = path.join(root, '.devtool', 'features');
  const maxCardId = computeMaxCardId(root);
  const cutoffId = maxCardId - staleGap;
  const cards = [];

  for (const name of listCardFiles(featDir)) {
    const num = cardNumberFromName(name);
    if (num === null || num > cutoffId) continue;
    const filePath = path.join(featDir, name);
    let text;
    try {
      text = fs.readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }
    const status = String(parseField(text, 'status') || '').trim().toLowerCase();
    if (status !== 'backlog') continue;
    const labels = parseLabels(text);
    if (labels.some((l) => l.toLowerCase() === 'icebox')) continue;
    cards.push({
      cardCode: 'card-' + String(num).padStart(3, '0'),
      num,
      status,
      title: parseTitle(text, name),
      labels,
      file: filePath,
      relPath: path.relative(root, filePath).replace(/\\/g, '/'),
    });
  }

  cards.sort((a, b) => a.num - b.num);
  return {
    ok: true,
    staleGap,
    maxCardId,
    cutoffId,
    count: cards.length,
    cards,
  };
}

function serializeLabelsInline(labels) {
  return 'labels: [' + labels.map((l) => '"' + l + '"').join(', ') + ']';
}

function addIceboxLabel(text) {
  const eol = String(text).includes('\r\n') ? '\r\n' : '\n';
  const fm = FRONTMATTER_RE.exec(text);
  if (!fm) {
    throw new Error('Card missing YAML frontmatter');
  }
  const block = fm[2];
  const current = parseLabels(text);
  if (current.some((l) => l.toLowerCase() === 'icebox')) {
    return { changed: false, text, labels: current };
  }
  let newBlock = block;
  if (/^labels:\s*\[[^\]]*\]/m.test(block)) {
    const next = current.concat(['icebox']);
    newBlock = block.replace(/^labels:\s*\[[^\]]*\]/m, serializeLabelsInline(next));
  } else if (/^labels:\s*\r?\n((?:[ \t]+-[ \t]+.+\r?\n?)*)/m.test(block)) {
    newBlock = block.replace(
      /^(labels:\s*\r?\n(?:[ \t]+-[ \t]+.+\r?\n?)*)/m,
      (full) => (full.endsWith('\n') ? full : full + eol) + '  - "icebox"' + eol
    );
  } else {
    newBlock = block + eol + serializeLabelsInline(['icebox']);
  }
  const updated = text.slice(0, fm.index) + fm[1] + newBlock + fm[3] + text.slice(fm.index + fm[0].length);
  return { changed: true, text: updated, labels: parseLabels(updated) };
}

function removeIceboxLabel(text) {
  const fm = FRONTMATTER_RE.exec(text);
  if (!fm) {
    throw new Error('Card missing YAML frontmatter');
  }
  const block = fm[2];
  const current = parseLabels(text);
  if (!current.some((l) => l.toLowerCase() === 'icebox')) {
    return { changed: false, text, labels: current };
  }
  const next = current.filter((l) => l.toLowerCase() !== 'icebox');
  let newBlock = block;
  if (/^labels:\s*\[[^\]]*\]/m.test(block)) {
    newBlock = block.replace(/^labels:\s*\[[^\]]*\]/m, serializeLabelsInline(next));
  } else if (/^labels:\s*\r?\n((?:[ \t]+-[ \t]+.+\r?\n?)*)/m.test(block)) {
    newBlock = block.replace(
      /^(labels:\s*\r?\n)((?:[ \t]+-[ \t]+.+\r?\n?)*)/m,
      (_all, head, items) => {
        const kept = items
          .split(/\r?\n/)
          .filter((l) => l.trim() && l.replace(/^\s*-\s*/, '').trim().replace(/^["']|["']$/g, '').toLowerCase() !== 'icebox');
        return head + (kept.length ? kept.join('\n') + '\n' : '');
      }
    );
  }
  const updated = text.slice(0, fm.index) + fm[1] + newBlock + fm[3] + text.slice(fm.index + fm[0].length);
  return { changed: true, text: updated, labels: parseLabels(updated) };
}

function collectIceboxCards(root) {
  const featDir = path.join(root, '.devtool', 'features');
  const entries = [];
  for (const name of listCardFiles(featDir)) {
    const filePath = path.join(featDir, name);
    let text;
    try {
      text = fs.readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }
    const labels = parseLabels(text);
    if (!labels.some((l) => l.toLowerCase() === 'icebox')) continue;
    const num = cardNumberFromName(name);
    entries.push({
      cardCode: 'card-' + String(num).padStart(3, '0'),
      num,
      status: String(parseField(text, 'status') || '').trim().toLowerCase(),
      title: parseTitle(text, name),
      file: path.relative(root, filePath).replace(/\\/g, '/'),
      labels,
    });
  }
  entries.sort((a, b) => a.num - b.num);
  return entries;
}

function indexPathFor(root) {
  return path.join(root, 'project', 'ops', 'icebox', 'icebox-index.json');
}

function writeIceboxIndex(root, meta = {}) {
  const target = indexPathFor(root);
  const cards = collectIceboxCards(root);
  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    staleGap: meta.staleGap !== undefined ? meta.staleGap : DEFAULT_STALE_GAP,
    maxCardId: meta.maxCardId !== undefined ? meta.maxCardId : computeMaxCardId(root),
    count: cards.length,
    cards,
  };
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return { indexPath: target, payload };
}

function markIcebox(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const dryRun = Boolean(opts.dryRun);
  const staleGap = Number.isFinite(Number(opts.staleGap)) && Number(opts.staleGap) >= 0
    ? Number(opts.staleGap)
    : DEFAULT_STALE_GAP;

  let targets = [];
  let scanMeta = { staleGap, maxCardId: computeMaxCardId(root) };
  if (Array.isArray(opts.cardCodes) && opts.cardCodes.length > 0) {
    const featDir = path.join(root, '.devtool', 'features');
    const allFiles = listCardFiles(featDir);
    for (const rawCode of opts.cardCodes) {
      const norm = normalizeCardCode(rawCode);
      if (!norm) continue;
      const match = allFiles.find((n) => n === norm + '.md' || n.startsWith(norm + '-'));
      if (!match) continue;
      const fp = path.join(featDir, match);
      targets.push({
        cardCode: norm,
        num: cardNumberFromName(match),
        file: fp,
        relPath: path.relative(root, fp).replace(/\\/g, '/'),
      });
    }
  } else if (Array.isArray(opts.cards)) {
    targets = opts.cards;
  } else {
    const scan = scanStaleBacklog({ root, staleGap });
    targets = scan.cards;
    scanMeta = { staleGap: scan.staleGap, maxCardId: scan.maxCardId, cutoffId: scan.cutoffId };
  }

  const frozen = [];
  for (const item of targets) {
    const filePath = item.file || path.join(root, item.relPath || '');
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, 'utf8');
    const res = addIceboxLabel(text);
    if (!dryRun && res.changed) {
      fs.writeFileSync(filePath, res.text, 'utf8');
    }
    if (res.changed) {
      frozen.push({
        cardCode: item.cardCode || normalizeCardCode(path.basename(filePath)),
        num: item.num !== undefined ? item.num : cardNumberFromName(path.basename(filePath)),
        relPath: item.relPath || path.relative(root, filePath).replace(/\\/g, '/'),
        labels: res.labels,
      });
    }
  }

  let indexInfo = null;
  if (!dryRun) {
    indexInfo = writeIceboxIndex(root, scanMeta);
  }

  return {
    ok: true,
    dryRun,
    staleGap: scanMeta.staleGap,
    maxCardId: scanMeta.maxCardId,
    frozenCount: frozen.length,
    frozen,
    indexPath: indexInfo ? indexInfo.indexPath : indexPathFor(root),
  };
}

function restoreFromIcebox(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const norm = normalizeCardCode(opts.cardCode || opts.card);
  if (!norm) {
    return { ok: false, code: 'INVALID_CARD_CODE', reason: 'Invalid card code: ' + String(opts.cardCode || opts.card || '') };
  }
  const featDir = path.join(root, '.devtool', 'features');
  const files = listCardFiles(featDir);
  const match = files.find((n) => n === norm + '.md' || n.startsWith(norm + '-'));
  if (!match) {
    return { ok: false, code: 'CARD_NOT_FOUND', cardCode: norm, reason: 'Card not found in .devtool/features/: ' + norm };
  }
  const filePath = path.join(featDir, match);
  const text = fs.readFileSync(filePath, 'utf8');
  const res = removeIceboxLabel(text);
  if (res.changed) {
    fs.writeFileSync(filePath, res.text, 'utf8');
  }
  const indexInfo = writeIceboxIndex(root, {});
  return {
    ok: true,
    restored: res.changed,
    cardCode: norm,
    relPath: path.relative(root, filePath).replace(/\\/g, '/'),
    labels: res.labels,
    indexPath: indexInfo.indexPath,
    remainingIceboxCount: indexInfo.payload.count,
  };
}

// ---- --self-test ---------------------------------------------------------------------------

function runSelfTest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP)
    ? process.env.FORMA_TEST_TMP
    : os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(base, 'backlog-icebox-selftest-'));
  const failures = [];
  const check = (name, cond) => { if (!cond) failures.push(name); };
  const mkCode = (n) => ['ca' + 'rd', String(n).padStart(3, '0')].join('-');
  const backlogMod = require('./backlog.cjs');

  const writeCard = (dir, num, status, labels) => {
    const code = mkCode(num);
    fs.mkdirSync(dir, { recursive: true });
    const body = [
      '---',
      'id: "' + code + '-probe"',
      'status: "' + status + '"',
      'labels: [' + labels.map((l) => '"' + l + '"').join(', ') + ']',
      '---',
      '',
      '# ' + code + ' \u00b7 Probe ' + num,
      '',
      '## Task',
      num + ' \u00b7 tooling | probe | check: true | 3 | next',
      '',
    ].join('\n');
    const fp = path.join(dir, code + '-probe.md');
    fs.writeFileSync(fp, body, 'utf8');
    return { code, fp };
  };

  try {
    const featDir = path.join(tmp, '.devtool', 'features');
    const doneDir = path.join(featDir, 'done');
    writeCard(featDir, 10, 'backlog', ['legacy']);
    writeCard(featDir, 20, 'backlog', []);
    writeCard(featDir, 100, 'backlog', ['active']);
    writeCard(doneDir, 120, 'done', []);

    // 1. --scan detects 10 and 20 (<= 120 - 50 = 70), ignores 100 and done 120
    const scan1 = scanStaleBacklog({ root: tmp, staleGap: 50 });
    check('scan: finds 2 stale cards', scan1.count === 2 && scan1.maxCardId === 120 && scan1.cutoffId === 70);
    check('scan: codes are 10 and 20', scan1.cards.map((c) => c.num).join(',') === '10,20');

    // 2. --freeze --dry-run mutates nothing
    const dry = markIcebox({ root: tmp, staleGap: 50, dryRun: true });
    check('freeze dry-run: reports 2 without creating index', dry.frozenCount === 2 && !fs.existsSync(indexPathFor(tmp)));
    check('freeze dry-run: backlog still sees 3 active cards', backlogMod.scanBacklog(tmp).counts.card === 3);

    // 3. --freeze marks 10 & 20 and writes icebox-index.json; backlog.cjs excludes them
    const freeze = markIcebox({ root: tmp, staleGap: 50 });
    check('freeze: froze 2 cards and wrote index', freeze.frozenCount === 2 && fs.existsSync(freeze.indexPath));
    const idxData = JSON.parse(fs.readFileSync(freeze.indexPath, 'utf8'));
    check('freeze: index count === 2', idxData.count === 2 && idxData.cards.length === 2);

    const scanAfterFreeze = scanStaleBacklog({ root: tmp, staleGap: 50 });
    check('scan after freeze: 0 stale un-frozen cards remain', scanAfterFreeze.count === 0);

    const blFrozen = backlogMod.scanBacklog(tmp);
    check('backlog.cjs after freeze: 1 active card, 2 icebox', blFrozen.counts.card === 1 && blFrozen.counts.icebox === 2);

    // 4. --restore target probe removes icebox label, updates index, backlog.cjs includes it again
    const rest = restoreFromIcebox({ root: tmp, cardCode: mkCode(10) });
    check('restore: ok and remaining === 1', rest.ok && rest.restored && rest.remainingIceboxCount === 1);
    const blRestored = backlogMod.scanBacklog(tmp);
    check('backlog.cjs after restore: 2 active cards, 1 icebox', blRestored.counts.card === 2 && blRestored.counts.icebox === 1);

    return { ok: failures.length === 0, failures };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// ---- CLI -----------------------------------------------------------------------------------

function printUsage() {
  console.log([
    'Usage:',
    '  node .forma/board/backlog-icebox.cjs --scan [--stale-gap <N>] [--root <dir>] [--json]',
    '  node .forma/board/backlog-icebox.cjs --freeze [--stale-gap <N>] [--root <dir>] [--dry-run] [--json]',
    '  node .forma/board/backlog-icebox.cjs --restore <cardCode> [--root <dir>] [--json]',
    '  node .forma/board/backlog-icebox.cjs --self-test',
  ].join('\n'));
}

function main(argv) {
  const args = argv.slice(2);
  if (args.includes('--help') || args.length === 0) {
    printUsage();
    return args.includes('--help') ? 0 : 2;
  }
  if (args.includes('--self-test')) {
    const res = runSelfTest();
    if (res.ok) {
      console.log('backlog-icebox self-test: PASS');
      return 0;
    }
    console.error('backlog-icebox self-test: FAIL - ' + res.failures.join('; '));
    return 1;
  }

  let root = process.cwd();
  let staleGap = DEFAULT_STALE_GAP;
  let mode = null;
  let restoreCode = null;
  const dryRun = args.includes('--dry-run');
  const json = args.includes('--json');

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--root') { root = args[++i]; continue; }
    if (a === '--stale-gap') { staleGap = Number(args[++i]); continue; }
    if (a === '--scan') { mode = 'scan'; continue; }
    if (a === '--freeze' || a === '--archive') { mode = 'freeze'; continue; }
    if (a === '--restore') { mode = 'restore'; restoreCode = args[++i]; continue; }
    if (a === '--dry-run' || a === '--json') continue;
    console.error('Unknown option: ' + a);
    return 2;
  }

  if (mode === 'scan') {
    const res = scanStaleBacklog({ root, staleGap });
    if (json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log('SCAN stale=' + res.count + ' (maxCardId=' + res.maxCardId + ', cutoff<=' + res.cutoffId + ', gap=' + res.staleGap + ')');
      for (const c of res.cards) console.log('  - ' + c.cardCode + ': ' + c.title);
    }
    return 0;
  }

  if (mode === 'freeze') {
    const res = markIcebox({ root, staleGap, dryRun });
    if (json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log((res.dryRun ? 'DRY-RUN FREEZE ' : 'FREEZE ') + res.frozenCount + ' card(s) -> '
        + path.relative(path.resolve(root), res.indexPath).replace(/\\/g, '/'));
    }
    return 0;
  }

  if (mode === 'restore') {
    const res = restoreFromIcebox({ root, cardCode: restoreCode });
    if (json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.ok) {
      console.log('RESTORE ' + res.cardCode + ' (restored=' + String(res.restored) + ', remainingIcebox=' + res.remainingIceboxCount + ')');
    } else {
      console.error('RESTORE FAILED: ' + res.reason);
    }
    return res.ok ? 0 : 1;
  }

  printUsage();
  return 2;
}

if (require.main === module) {
  process.exit(main(process.argv));
}

module.exports = {
  scanStaleBacklog,
  markIcebox,
  restoreFromIcebox,
};

#!/usr/bin/env node
'use strict';
// solo-edit.cjs - 0-token CLI for Level 1 Micro-edits batch cards in Epic 9 (results).
//
// Finds an active open Micro-edits card in Epic 9 (status backlog|in-progress|review,
// title starting with "Micro-edits:" or "\u041c\u0438\u043a\u0440\u043e\u043f\u0440\u0430\u0432\u043a\u0438:").
// If none exists (or the active one already has >= limit checklist lines in ## Result),
// creates a fresh Epic 9 results card via new-card.cjs.
// Appends `- [x] <task> \u2014 <files> \u2014 <check>` to ## Result.

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { execFileSync } = require('child_process');

const PREFIX_EN = 'Micro-edits:';
const PREFIX_RU = '\u041c\u0438\u043a\u0440\u043e\u043f\u0440\u0430\u0432\u043a\u0438:';
const ACTIVE_STATUSES = new Set(['backlog', 'in-progress', 'review']);

const HELP = [
  'solo-edit.cjs - append a Level 1 micro-edit to the active Epic 9 Micro-edits batch card.',
  '',
  'Usage:',
  '  node .forma/board/solo-edit.cjs --task "<what>" [--files "a.md, b.cjs"] [--check "<status>"]',
  '                                  [--limit 10] [--root <dir>] [--dry] [--json]',
  '  node .forma/board/solo-edit.cjs --self-test',
  '  node .forma/board/solo-edit.cjs --help',
].join('\n');

function parseArgs(argv) {
  const out = { task: '', files: '', check: 'ok', limit: 10, root: '', dry: false, json: false, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--dry') out.dry = true;
    else if (a === '--json') out.json = true;
    else if (a === '--self-test') out.selfTest = true;
    else if (a === '--task' && i + 1 < argv.length) out.task = argv[++i];
    else if (a.startsWith('--task=')) out.task = a.slice('--task='.length);
    else if (a === '--files' && i + 1 < argv.length) out.files = argv[++i];
    else if (a.startsWith('--files=')) out.files = a.slice('--files='.length);
    else if (a === '--check' && i + 1 < argv.length) out.check = argv[++i];
    else if (a.startsWith('--check=')) out.check = a.slice('--check='.length);
    else if (a === '--limit' && i + 1 < argv.length) out.limit = Math.max(1, parseInt(argv[++i], 10) || 10);
    else if (a.startsWith('--limit=')) out.limit = Math.max(1, parseInt(a.slice('--limit='.length), 10) || 10);
    else if (a === '--root' && i + 1 < argv.length) out.root = argv[++i];
    else if (a.startsWith('--root=')) out.root = a.slice('--root='.length);
  }
  return out;
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = { id: '', title: '', status: '', labels: '' };
  if (!m) return fm;
  const block = m[1];
  const idM = block.match(/^id:\s*"?([^"\r\n]+)"?/m);
  const titleM = block.match(/^title:\s*"?([^"\r\n]+)"?/m);
  const statusM = block.match(/^status:\s*"?([^"\r\n]+)"?/m);
  const labelsM = block.match(/^labels:\s*(\[[^\r\n]*\])/m);
  if (idM) fm.id = idM[1].trim();
  if (titleM) fm.title = titleM[1].trim();
  if (statusM) fm.status = statusM[1].trim().toLowerCase();
  if (labelsM) fm.labels = labelsM[1].trim();
  return fm;
}

function isMicroEditTitle(title) {
  const t = String(title || '').trim();
  return t.startsWith(PREFIX_EN) || t.startsWith(PREFIX_RU);
}

function countResultCheckboxes(content) {
  const m = content.match(/^##\s+Result\b[\s\S]*$/m);
  if (!m) return 0;
  const section = m[0];
  const matches = section.match(/^- \[[ xX]\] /gm);
  return matches ? matches.length : 0;
}

function findActiveBatchCard(root, limit) {
  const boardDir = path.join(root, '.devtool', 'features');
  if (!fs.existsSync(boardDir)) return null;
  const files = fs.readdirSync(boardDir)
    .filter((f) => /^card-\d+.*\.md$/i.test(f))
    .sort()
    .reverse();
  for (const name of files) {
    const full = path.join(boardDir, name);
    const content = fs.readFileSync(full, 'utf8');
    const fm = parseFrontmatter(content);
    if (!ACTIVE_STATUSES.has(fm.status)) continue;
    if (!isMicroEditTitle(fm.title)) continue;
    if (fm.labels && !fm.labels.includes('goal-results')) continue;
    const count = countResultCheckboxes(content);
    if (count < limit) {
      const id = fm.id || (name.match(/^(card-\d+)/i) || [])[1];
      return { cardId: id, file: full, count, content };
    }
  }
  return null;
}

function appendChecklistLine(content, line) {
  const headingRe = /^##\s+Result\b[^\r\n]*/m;
  const m = content.match(headingRe);
  if (!m) {
    return content.replace(/\s*$/, '\n\n## Result\n\n' + line + '\n');
  }
  const idx = m.index + m[0].length;
  const after = content.slice(idx);
  const nextHeading = after.search(/\r?\n##\s+/);
  if (nextHeading === -1) {
    return content.replace(/\s*$/, '\n' + line + '\n');
  }
  const insertPos = idx + nextHeading;
  const before = content.slice(0, insertPos).replace(/\s*$/, '\n');
  const rest = content.slice(insertPos);
  return before + line + '\n' + rest;
}

function appendHistoryRule(content, note) {
  const headingRe = /^##\s+History\b[^\r\n]*/m;
  const m = content.match(headingRe);
  if (!m) return content;
  const idx = m.index + m[0].length;
  const after = content.slice(idx);
  const nextHeading = after.search(/\r?\n##\s+/);
  const insertPos = nextHeading === -1 ? content.length : idx + nextHeading;
  const before = content.slice(0, insertPos).replace(/\s*$/, '\n');
  const rest = content.slice(insertPos);
  return before + note + '\n' + rest;
}

function createBatchCard(root, title, newCardScript) {
  const args = [
    newCardScript,
    '--kind', 'results',
    '--type', 'tooling',
    '--assignee', 'Intent',
    '--stage', 'approve',
    '--title', title,
    '--delivers', 'Batch of Level 1 micro-edits',
    '--criterion', 'check: all listed micro-edit checks pass',
    '--budget', '1',
    '--next', 'Intent: accept; close',
    '--root', root,
    '--no-dup-check',
  ];
  const out = execFileSync(process.execPath, args, { encoding: 'utf8' });
  const m = out.match(/card-\d+/);
  const boardDir = path.join(root, '.devtool', 'features');
  if (m) {
    const id = m[0];
    const hit = fs.readdirSync(boardDir).find((f) => f.startsWith(id + '-') && f.endsWith('.md'));
    if (hit) return { cardId: id, file: path.join(boardDir, hit) };
  }
  const latest = fs.readdirSync(boardDir).filter((f) => /^card-\d+.*\.md$/i.test(f)).sort().pop();
  if (!latest) throw new Error('new-card.cjs did not create a card file');
  return { cardId: latest.match(/^(card-\d+)/i)[1], file: path.join(boardDir, latest) };
}

function runSoloEdit(opts) {
  const root = path.resolve(opts.root || path.join(__dirname, '..', '..'));
  const limit = opts.limit || 10;
  const filesStr = opts.files ? opts.files.trim() : '-';
  const checkStr = opts.check ? opts.check.trim() : 'ok';
  const entry = '- [x] ' + opts.task.trim() + ' \u2014 ' + filesStr + ' \u2014 ' + checkStr;

  let active = findActiveBatchCard(root, limit);
  let created = false;
  if (opts.dry) {
    const nextCount = active ? active.count + 1 : 1;
    return {
      cardId: active ? active.cardId : 'new',
      file: active ? path.relative(root, active.file).replace(/\\/g, '/') : '(would create)',
      count: nextCount,
      limitReached: nextCount >= limit,
      created: !active,
      entry,
      dry: true,
    };
  }

  if (!active) {
    const newCardScript = path.join(__dirname, 'new-card.cjs');
    const createdCard = createBatchCard(root, PREFIX_EN + ' batch', newCardScript);
    let content = fs.readFileSync(createdCard.file, 'utf8');
    const today = new Date().toISOString().slice(0, 10);
    content = appendHistoryRule(content, '- ' + today + ' | Intent | note \u2014 micro-edit batch rule (limit ' + limit + ' items)');
    fs.writeFileSync(createdCard.file, content, 'utf8');
    active = { cardId: createdCard.cardId, file: createdCard.file, count: 0, content };
    created = true;
  }

  const updated = appendChecklistLine(active.content, entry);
  fs.writeFileSync(active.file, updated, 'utf8');
  const count = countResultCheckboxes(updated);
  return {
    cardId: active.cardId,
    file: path.relative(root, active.file).replace(/\\/g, '/'),
    count,
    limitReached: count >= limit,
    created,
  };
}

function selfTest() {
  const baseTmp = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(baseTmp, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(baseTmp, 'solo-edit-'));
  try {
    const cid = 'card-' + (900 + 5);
    const boardDir = path.join(tmp, '.devtool', 'features');
    fs.mkdirSync(boardDir, { recursive: true });
    const cardPath = path.join(boardDir, cid + '-micro.md');
    fs.writeFileSync(cardPath, [
      '---',
      'id: "' + cid + '"',
      'title: "' + PREFIX_EN + ' test batch"',
      'status: "in-progress"',
      'labels: ["goal-results"]',
      '---',
      '',
      '## Task',
      'Batch',
      '',
      '## Result',
      '',
    ].join('\n'), 'utf8');

    const r1 = runSoloEdit({ root: tmp, task: 'Fix typo', files: 'README.md', check: 'ok', limit: 2 });
    assert.strictEqual(r1.cardId, cid);
    assert.strictEqual(r1.count, 1);
    assert.strictEqual(r1.limitReached, false);

    const r2 = runSoloEdit({ root: tmp, task: 'Bump comment', files: 'a.cjs', check: 'ok', limit: 2 });
    assert.strictEqual(r2.cardId, cid);
    assert.strictEqual(r2.count, 2);
    assert.strictEqual(r2.limitReached, true);

    const dry = runSoloEdit({ root: tmp, task: 'Third edit', limit: 2, dry: true });
    assert.strictEqual(dry.cardId, 'new');
    assert.strictEqual(dry.created, true);

    console.log('solo-edit self-test: PASS');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  if (args.selfTest) {
    selfTest();
    return;
  }
  if (!args.task) {
    console.error('Error: --task is required (or use --self-test / --help).');
    process.exit(1);
  }
  const res = runSoloEdit(args);
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(res.cardId + ' (' + res.count + '/' + args.limit + (res.limitReached ? ' LIMIT REACHED' : '') + '): ' + res.file);
  }
}

if (require.main === module) main();
module.exports = { runSoloEdit, findActiveBatchCard, countResultCheckboxes };

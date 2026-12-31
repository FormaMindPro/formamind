#!/usr/bin/env node
'use strict';
// card-preflight.cjs - 0-token preflight scanner for Spec/Kit/Intent.
//
// Flags:
//   --query "<keywords>"    Space/comma-separated search tokens (required unless --self-test/--help).
//   --files a.js,b.js       Optional comma-separated relative paths to check overlap with active cards.
//   --root <dir>            Project root (defaults to parent of .forma/).
//   --json                  Emit deterministic JSON output.
//   --self-test             Run hermetic isolated self-test in FORMA_TEST_TMP (os.tmpdir() fallback).
//   --help                  Print this help.

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');

const HELP = [
  'card-preflight.cjs - 0-token preflight scanner across experience, board, VARS/ROADMAP, and resources.',
  '',
  'Usage:',
  '  node .forma/scripts/card-preflight.cjs --query "<keywords>" [--files a.js,b.js] [--root <dir>] [--json]',
  '  node .forma/scripts/card-preflight.cjs --self-test',
  '  node .forma/scripts/card-preflight.cjs --help',
].join('\n');

function parseArgs(argv) {
  const out = { query: '', files: [], root: '', json: false, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--json') out.json = true;
    else if (a === '--self-test') out.selfTest = true;
    else if (a === '--query' && i + 1 < argv.length) out.query = argv[++i];
    else if (a.startsWith('--query=')) out.query = a.slice('--query='.length);
    else if (a === '--files' && i + 1 < argv.length) {
      out.files = out.files.concat(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (a.startsWith('--files=')) {
      out.files = out.files.concat(a.slice('--files='.length).split(',').map((s) => s.trim()).filter(Boolean));
    } else if (a === '--root' && i + 1 < argv.length) out.root = argv[++i];
    else if (a.startsWith('--root=')) out.root = a.slice('--root='.length);
  }
  return out;
}

function tokenize(query) {
  if (!query) return [];
  const raw = String(query).toLowerCase().split(/[^a-z0-9\u0400-\u04ff_-]+/i);
  const seen = new Set();
  const out = [];
  for (const t of raw) {
    if (t.length >= 2 && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

function normRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
}

function listFiles(dir, extFilter) {
  if (!fs.existsSync(dir)) return [];
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && (!extFilter || extFilter.test(d.name)))
      .map((d) => path.join(dir, d.name))
      .sort();
  } catch {
    return [];
  }
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = { id: '', title: '', status: '' };
  if (!m) return fm;
  const block = m[1];
  const idM = block.match(/^id:\s*"?([^"\r\n]+)"?/m);
  const titleM = block.match(/^title:\s*"?([^"\r\n]+)"?/m);
  const statusM = block.match(/^status:\s*"?([^"\r\n]+)"?/m);
  if (idM) fm.id = idM[1].trim();
  if (titleM) fm.title = titleM[1].trim();
  if (statusM) fm.status = statusM[1].trim().toLowerCase();
  return fm;
}

function scoreText(text, tokens) {
  if (!tokens.length) return 0;
  const lower = text.toLowerCase();
  let hits = 0;
  for (const t of tokens) {
    if (lower.includes(t)) hits++;
  }
  return hits;
}

function scanExperience(root, tokens) {
  const dir = path.join(root, 'project', 'experience');
  const matches = [];
  for (const file of listFiles(dir, /\.md$/i)) {
    const content = fs.readFileSync(file, 'utf8');
    const name = path.basename(file);
    const hits = scoreText(name + '\n' + content, tokens);
    if (hits > 0) {
      matches.push({ file: 'project/experience/' + name, hits });
    }
  }
  matches.sort((a, b) => b.hits - a.hits || a.file.localeCompare(b.file));
  return matches.slice(0, 10);
}

function scanBoardAndOverlaps(root, tokens, reqFiles) {
  const activeStatuses = new Set(['backlog', 'todo', 'in-progress', 'review']);
  const boardDir = path.join(root, '.devtool', 'features');
  const doneDir = path.join(boardDir, 'done');
  const graphDir = path.join(root, '.forma', 'living', 'graphs', 'board');
  const graphExists = fs.existsSync(graphDir) && fs.readdirSync(graphDir).length > 0;
  const normFiles = reqFiles.map(normRel).filter(Boolean);

  const similar = [];
  const overlaps = [];

  const sources = [
    { dir: boardDir, isDone: false },
    { dir: doneDir, isDone: true },
  ];

  for (const src of sources) {
    for (const file of listFiles(src.dir, /^card-\d+.*\.md$/i)) {
      const content = fs.readFileSync(file, 'utf8');
      const fm = parseFrontmatter(content);
      const base = path.basename(file);
      const id = fm.id || (base.match(/^(card-\d+)/i) || [])[1] || base;
      const status = fm.status || (src.isDone ? 'done' : '');
      const rel = (src.isDone ? '.devtool/features/done/' : '.devtool/features/') + base;

      const hits = scoreText(id + ' ' + fm.title + ' ' + content, tokens);
      if (hits > 0) {
        similar.push({ id, title: fm.title || base, status, hits, file: rel });
      }

      if (!src.isDone && activeStatuses.has(status) && normFiles.length > 0) {
        const lower = content.replace(/\\/g, '/').toLowerCase();
        const hitFiles = [];
        for (const f of normFiles) {
          if (lower.includes(f)) hitFiles.push(f);
        }
        if (hitFiles.length > 0) {
          overlaps.push({ id, status, title: fm.title || base, files: hitFiles, file: rel });
        }
      }
    }
  }

  similar.sort((a, b) => b.hits - a.hits || a.id.localeCompare(b.id));
  overlaps.sort((a, b) => a.id.localeCompare(b.id));

  let historySimilarLine = 'Similar: graph empty.';
  if (similar.length > 0) {
    const ids = similar.slice(0, 5).map((s) => s.id).join(', ');
    historySimilarLine = 'Similar: ' + ids + '.';
  } else if (graphExists) {
    historySimilarLine = 'Similar: none.';
  }

  return { similar: similar.slice(0, 10), overlaps, graphExists, historySimilarLine };
}

function scanVarsAndRoadmap(root, tokens) {
  const varsMatches = [];
  const varsDirs = [path.join(root, 'project', 'VARS'), path.join(root, 'VARS')];
  const seenVars = new Set();
  for (const dir of varsDirs) {
    for (const file of listFiles(dir, /\.md$/i)) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(root, file).replace(/\\/g, '/');
      const keyRe = /\[\[([^\]]+)\]\]/g;
      let m;
      while ((m = keyRe.exec(content)) !== null) {
        const key = m[1].trim();
        if (seenVars.has(key)) continue;
        if (scoreText(key, tokens) > 0) {
          seenVars.add(key);
          varsMatches.push({ key, file: rel });
        }
      }
    }
  }
  varsMatches.sort((a, b) => a.key.localeCompare(b.key));

  const roadmapMatches = [];
  const roadmapPaths = [path.join(root, 'project', 'ROADMAP.md'), path.join(root, 'ROADMAP.md')];
  for (const rp of roadmapPaths) {
    if (!fs.existsSync(rp)) continue;
    const rel = path.relative(root, rp).replace(/\\/g, '/');
    const lines = fs.readFileSync(rp, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (/^#{1,4}\s+/.test(line) && scoreText(line, tokens) > 0) {
        roadmapMatches.push({ heading: line.trim(), file: rel });
      }
    }
  }

  return { vars: varsMatches.slice(0, 20), roadmap: roadmapMatches.slice(0, 10) };
}

function scanResources(root, tokens) {
  const resDir = path.join(root, 'project', 'resources');
  const matches = [];
  if (!fs.existsSync(resDir)) return matches;
  function walk(dir, depth) {
    if (depth > 3) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      const rel = path.relative(root, full).replace(/\\/g, '/');
      if (e.isDirectory()) {
        walk(full, depth + 1);
      } else if (e.isFile()) {
        let hits = scoreText(e.name, tokens);
        if (hits === 0 && /\.(md|txt|json)$/i.test(e.name)) {
          try {
            const st = fs.statSync(full);
            if (st.size <= 65536) {
              hits = scoreText(fs.readFileSync(full, 'utf8'), tokens);
            }
          } catch { /* ignore unreadable */ }
        }
        if (hits > 0) matches.push({ file: rel, hits });
      }
    }
  }
  walk(resDir, 0);
  matches.sort((a, b) => b.hits - a.hits || a.file.localeCompare(b.file));
  return matches.slice(0, 10);
}

function runPreflight(root, query, files) {
  const tokens = tokenize(query);
  const experience = scanExperience(root, tokens);
  const board = scanBoardAndOverlaps(root, tokens, files);
  const meta = scanVarsAndRoadmap(root, tokens);
  const resources = scanResources(root, tokens);
  return {
    query: String(query || ''),
    tokens,
    experience,
    similar_cards: board.similar,
    file_overlaps: board.overlaps,
    vars_keys: meta.vars,
    roadmap_goals: meta.roadmap,
    resources,
    history_similar_line: board.historySimilarLine,
  };
}

function formatText(res) {
  const lines = [
    res.history_similar_line,
    'Experience matches: ' + res.experience.length,
    'Similar cards: ' + res.similar_cards.length,
    'File overlaps: ' + res.file_overlaps.length,
    'VARS keys: ' + res.vars_keys.length,
    'ROADMAP goals: ' + res.roadmap_goals.length,
    'Resources: ' + res.resources.length,
  ];
  for (const ov of res.file_overlaps) {
    lines.push('  OVERLAP ' + ov.id + ' (' + ov.status + '): ' + ov.files.join(', '));
  }
  return lines.join('\n');
}

function selfTest() {
  const baseTmp = process.env.FORMA_TEST_TMP || os.tmpdir();
  fs.mkdirSync(baseTmp, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(baseTmp, 'card-preflight-'));
  try {
    const cid1 = 'card-' + (900 + 1);
    const cid2 = 'card-' + (900 + 2);
    fs.mkdirSync(path.join(tmp, 'project', 'experience'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.devtool', 'features', 'done'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'VARS'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'project', 'resources'), { recursive: true });

    fs.writeFileSync(path.join(tmp, 'project', 'experience', 'cache-notes.md'), 'Wave cache sorting tip\n');
    fs.writeFileSync(
      path.join(tmp, '.devtool', 'features', cid1 + '-sample.md'),
      '---\nid: "' + cid1 + '"\ntitle: "Optimize cache sorting"\nstatus: "in-progress"\n---\nEdits src/alpha.js\n'
    );
    fs.writeFileSync(
      path.join(tmp, '.devtool', 'features', 'done', cid2 + '-old.md'),
      '---\nid: "' + cid2 + '"\ntitle: "Legacy cache note"\nstatus: "done"\n---\nDone\n'
    );
    fs.writeFileSync(path.join(tmp, 'project', 'VARS', 'config.md'), 'Key [[cache_ttl_sec]]\n');
    fs.writeFileSync(path.join(tmp, 'project', 'ROADMAP.md'), '## Goal: Faster Cache\n');
    fs.writeFileSync(path.join(tmp, 'project', 'resources', 'cache-icon.svg'), '<svg/>');

    const res = runPreflight(tmp, 'cache sorting', ['src/alpha.js']);
    assert.strictEqual(res.experience.length, 1);
    assert.strictEqual(res.similar_cards.length, 2);
    assert.strictEqual(res.file_overlaps.length, 1);
    assert.strictEqual(res.file_overlaps[0].id, cid1);
    assert.strictEqual(res.vars_keys.length, 1);
    assert.strictEqual(res.vars_keys[0].key, 'cache_ttl_sec');
    assert.strictEqual(res.roadmap_goals.length, 1);
    assert.strictEqual(res.resources.length, 1);
    assert.ok(res.history_similar_line.startsWith('Similar: ' + cid1));

    const emptyTmp = path.join(tmp, 'empty');
    fs.mkdirSync(emptyTmp, { recursive: true });
    const emptyRes = runPreflight(emptyTmp, 'nothinghere', []);
    assert.strictEqual(emptyRes.history_similar_line, 'Similar: graph empty.');

    console.log('card-preflight self-test: PASS');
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
  const root = path.resolve(args.root || path.join(__dirname, '..', '..'));
  if (!args.query) {
    console.error('Error: --query is required (or use --self-test / --help).');
    process.exit(1);
  }
  const res = runPreflight(root, args.query, args.files);
  if (args.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(formatText(res));
  }
}

if (require.main === module) main();
module.exports = { runPreflight, tokenize };

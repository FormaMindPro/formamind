#!/usr/bin/env node
'use strict';
/**
 * loco-pipeline.cjs - Translate ru_RU.po files of WordPress plugins under
 * wp-content/languages/loco/plugins/ in one run.
 *
 * Usage:
 *   node .claude/scripts/loco-pipeline.cjs --domains fluent-roadmap[,..] --work <dir> --report <path.json> [--site <slug>] [--dry-run] [--write] [--llm]
 *
 * Stages per domain:
 *   fetch (read .po from site) -> pot (extract Loco template, merge locally) ->
 *   translate (tokenator_translator.cjs) -> check (po_shift_check.cjs, 0 shifted blocks) ->
 *   upload + compile (Loco writeAll, only with --write) -> verify (home page HTTP 200).
 *
 * Console: one JSON line. Exit codes: 0 ok, 1 work remains, 2 stop.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parsePo, formatPo, loadEnv } = require('./tokenator_translator.cjs');

const REMOTE_DIR = 'wp-content/languages/loco/plugins';
const RU_PLURAL_FORMS =
  'nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2);';

function resolveSiteSlug() {
  if (process.env.SITE_SLUG) return process.env.SITE_SLUG.trim();
  const envPath = path.resolve(__dirname, '..', '..', '.env');
  const loaded = loadEnv(envPath);
  return (process.env.SITE_SLUG || loaded.SITE_SLUG || '').trim();
}

function entryKey(e) {
  return (e.hasMsgctxt || e.msgctxt ? e.msgctxt : '') + '\u0004' + (e.msgid || '');
}

function cloneEntry(e) {
  return {
    linenum: e.linenum,
    translatorComments: (e.translatorComments || []).slice(),
    extractedComments: (e.extractedComments || []).slice(),
    occurrences: (e.occurrences || []).slice(),
    flags: (e.flags || []).slice(),
    obsolete: Boolean(e.obsolete),
    msgctxt: e.msgctxt || '',
    hasMsgctxt: Boolean(e.hasMsgctxt),
    msgid: e.msgid || '',
    msgid_plural: e.msgid_plural || '',
    msgstr: e.msgstr || '',
    msgstr_plural: Object.assign({}, e.msgstr_plural || {}),
  };
}

function mergePo(targetPo, templatePo) {
  const existingByKey = new Map();
  for (const e of targetPo.entries || []) {
    existingByKey.set(entryKey(e), e);
  }
  const seenKeys = new Set();
  const merged = [];

  for (const tpl of templatePo.entries || []) {
    if (tpl.obsolete) continue;
    const key = entryKey(tpl);
    seenKeys.add(key);
    const prev = existingByKey.get(key);
    if (prev) {
      const next = cloneEntry(tpl);
      next.obsolete = false;
      next.msgstr = prev.msgstr || '';
      next.msgstr_plural = Object.assign({}, prev.msgstr_plural || {});
      next.translatorComments = (prev.translatorComments || []).length > 0
        ? prev.translatorComments.slice()
        : (tpl.translatorComments || []).slice();
      if ((prev.flags || []).includes('fuzzy') && !next.flags.includes('fuzzy')) {
        next.flags.push('fuzzy');
      }
      merged.push(next);
    } else {
      merged.push(cloneEntry(tpl));
    }
  }

  for (const prev of targetPo.entries || []) {
    const key = entryKey(prev);
    if (!seenKeys.has(key)) {
      const obs = cloneEntry(prev);
      obs.obsolete = true;
      merged.push(obs);
    }
  }

  return {
    metadata: Object.assign({}, targetPo.metadata || {}),
    entries: merged,
  };
}

function hasPluralValue(e) {
  return Object.values(e.msgstr_plural || {}).some((v) => Boolean(v));
}

function countEmpties(po) {
  const entries = (po && po.entries) || [];
  let empty = 0;
  for (const e of entries) {
    if (!e.obsolete && e.msgid && !(e.msgstr || hasPluralValue(e))) {
      empty += 1;
    }
  }
  return [empty, entries.length];
}

function emptiesFromFile(filePath) {
  const po = parsePo(fs.readFileSync(filePath, 'utf8'));
  return countEmpties(po);
}

function pluginSnippet(dom) {
  return (
    "$pf=null; foreach(get_plugins() as $f=>$h){ if(($h['TextDomain']??'')==='" +
    dom +
    "') $pf=$f; } if(!$pf) return ['error'=>'no plugin'];"
  );
}

function runPhp(code, site) {
  const tmpFile = path.join(os.tmpdir(), 'loco-php-' + process.pid + '-' + Date.now() + '.json');
  fs.writeFileSync(tmpFile, JSON.stringify({ code }), 'utf8');
  let r;
  try {
    r = spawnSync(
      'novamira',
      ['--site', site, '--json', '--yes', '--max-output', '10485760', '--timeout', '60000', 'run', 'novamira/execute-php', '--input', '@' + tmpFile],
      { encoding: 'utf8', shell: process.platform === 'win32' }
    );
  } finally {
    try { fs.unlinkSync(tmpFile); } catch (_) { /* ignore */ }
  }
  let out;
  try {
    out = JSON.parse(r.stdout || '');
  } catch (_) {
    throw new Error('cli: ' + String(r.stderr || r.stdout || '').slice(0, 500));
  }
  const d = out.data || {};
  if (!out.ok || d.success === false) {
    throw new Error(JSON.stringify(out.error || d.error_message).slice(0, 500));
  }
  return d.return_value;
}

function fetchPo(dom, site) {
  return runPhp(
    "$p=WP_LANG_DIR.'/loco/plugins/" + dom + "-ru_RU.po'; return file_exists($p)?base64_encode(file_get_contents($p)):null;",
    site
  );
}

function fetchPot(dom, site) {
  return runPhp(
    pluginSnippet(dom) +
      " $b=Loco_package_Plugin::create($pf); $pr=$b->getDefaultProject(); $e=new Loco_gettext_Extraction($b);" +
      " $e->addProject($pr); return base64_encode($e->includeMeta()->getTemplate($pr->getDomain()->getName())->msgcat());",
    site
  );
}

function compilePo(dom, site) {
  return runPhp(
    pluginSnippet(dom) +
      " $f=new Loco_fs_File(WP_LANG_DIR.'/loco/plugins/" + dom + "-ru_RU.po'); $po=Loco_gettext_Data::load($f);" +
      " $c=new Loco_gettext_Compiler($f); $c->writeAll($po, Loco_package_Plugin::create($pf)->getDefaultProject());" +
      " $m=substr((string)$f,0,-3).'.mo'; return ['mo'=>file_exists($m)?filesize($m):0,'err'=>error_get_last()];",
    site
  );
}

function defaultRuMetadata(templateMeta) {
  return Object.assign({}, templateMeta || {}, {
    Language: 'ru_RU',
    'Plural-Forms': RU_PLURAL_FORMS,
  });
}

async function verifyHome(site) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('https://' + site + '/', { signal: controller.signal });
    return res.status;
  } catch (ex) {
    return String(ex.message || ex).slice(0, 200);
  } finally {
    clearTimeout(timer);
  }
}

function parseArgs(argv) {
  const args = {
    domains: null,
    work: null,
    report: null,
    site: resolveSiteSlug(),
    dryRun: false,
    write: false,
    llm: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === '--domains') args.domains = argv[++i];
    else if (v === '--work') args.work = argv[++i];
    else if (v === '--report') args.report = argv[++i];
    else if (v === '--site') args.site = argv[++i];
    else if (v === '--dry-run') args.dryRun = true;
    else if (v === '--write') args.write = true;
    else if (v === '--llm') args.llm = true;
    else throw new Error('Unknown argument: ' + v);
  }
  if (!args.domains || !args.work || !args.report) {
    throw new Error('Usage: loco-pipeline.cjs --domains a[,b] --work <dir> --report <path.json> [--site <slug>] [--dry-run] [--write] [--llm]');
  }
  return args;
}

async function main(argv = process.argv.slice(2)) {
  const a = parseArgs(argv);
  const work = a.dryRun ? path.join(a.work, 'dry-run') : a.work;
  const newDir = path.join(work, 'new');
  const doneDir = path.join(work, 'completed');
  fs.mkdirSync(newDir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });

  const details = [];
  let done = 0;
  let left = 0;
  let fatal = false;

  const domains = a.domains.split(',').map((d) => d.trim()).filter(Boolean);
  for (const dom of domains) {
    const rec = { domain: dom };
    const name = dom + '-ru_RU.po';
    try {
      const raw = fetchPo(dom, a.site);
      const rawBuf = raw ? Buffer.from(raw, 'base64') : null;
      rec.remote_bytes = rawBuf ? rawBuf.length : 0;

      const t = fetchPot(dom, a.site);
      if (t && typeof t === 'object') {
        throw new Error(t.error || 'template error');
      }
      const tpl = parsePo(Buffer.from(t, 'base64').toString('utf8'));
      const po = rawBuf
        ? parsePo(rawBuf.toString('utf8'))
        : { metadata: defaultRuMetadata(tpl.metadata), entries: [] };

      const before = po.entries.length;
      const merged = mergePo(po, tpl);
      rec.pot_entries = tpl.entries.length;
      rec.before = before;
      rec.after = merged.entries.length;

      for (const p of [path.join(newDir, name), path.join(doneDir, name)]) {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      const newPath = path.join(newDir, name);
      fs.writeFileSync(newPath, formatPo(merged), 'utf8');
      const [emptyBefore, total] = emptiesFromFile(newPath);
      rec.empty_before = emptyBefore;
      rec.total = total;

      const trArgs = [path.join(__dirname, 'tokenator_translator.cjs'), '--dir', work];
      if (a.dryRun) trArgs.push('--dry-run');
      const tr = spawnSync(process.execPath, trArgs, { encoding: 'utf8' });
      rec.translate_exit = tr.status;
      rec.translate_tail = String(tr.stdout || '').trim().split(/\r?\n/).slice(-2);

      const donePath = path.join(doneDir, name);
      const src = fs.existsSync(donePath) ? donePath : newPath;
      rec.empty_after = emptiesFromFile(src)[0];

      const scArgs = [path.join(__dirname, 'po_shift_check.cjs'), src];
      if (a.llm) scArgs.push('--llm');
      spawnSync(process.execPath, scArgs, { encoding: 'utf8' });
      const srPath = path.join(path.dirname(src), 'shift-report.json');
      const sr = JSON.parse(fs.readFileSync(srPath, 'utf8'))[0];
      rec.shift_blocks = sr.blocks.length;
      rec.suspicious = sr.suspicious.length;

      const ready = rec.empty_after === 0 && rec.shift_blocks === 0;
      if (a.write && !a.dryRun && ready) {
        const up = spawnSync(
          'novamira',
          ['--site', a.site, '--json', '--yes', 'upload', src, REMOTE_DIR + '/' + name],
          { encoding: 'utf8', shell: process.platform === 'win32' }
        );
        rec.upload = String(up.stdout || '').trim().slice(0, 300);
        rec.compile = compilePo(dom, a.site);
      } else {
        rec.site_write = 'skipped: ' + (a.dryRun ? 'dry-run' : !a.write ? 'no --write' : 'not ready');
      }
      if (ready) done += 1;
      else left += 1;
    } catch (ex) {
      rec.fatal = String(ex.message || ex).slice(0, 500);
      fatal = true;
    }
    details.push(rec);
  }

  const recHome = await verifyHome(a.site);
  details.push({ verify_home: recHome });

  fs.mkdirSync(path.dirname(path.resolve(a.report)), { recursive: true });
  fs.writeFileSync(a.report, JSON.stringify(details, null, 1), 'utf8');

  const status = fatal || recHome !== 200 ? 'stop' : left > 0 ? 'work' : 'ok';
  console.log(JSON.stringify({ status, done, left, report: a.report, dry_run: a.dryRun, write: a.write }));
  return { ok: 0, work: 1, stop: 2 }[status];
}

if (require.main === module) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err.message || err);
      process.exit(2);
    }
  );
}

module.exports = {
  REMOTE_DIR,
  RU_PLURAL_FORMS,
  resolveSiteSlug,
  mergePo,
  countEmpties,
  emptiesFromFile,
  defaultRuMetadata,
  pluginSnippet,
  parseArgs,
  main,
};

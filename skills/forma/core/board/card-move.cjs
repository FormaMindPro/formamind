#!/usr/bin/env node
// Handing a card to the next node in one call: status + assignee + the stage line + the board check (AGENTS.md §6–7).
//
//   node .forma/board/card-move.cjs <card> --to kit|run|intent|accept|close --note "<what is done>" [--node <node>] [--dry] [--allow-no-role]
//                                 [--engine <tag>] [--model <name>] [--role <name>]
//                                 [--agent-id <id> [--duration-ms MS] [--tokens N] [--cache-read R] [--turns K]]
//                                 [--kit "<text>"|-] [--result "<text>"|-] [--session-spend <NNN>]
//   node .forma/board/card-move.cjs <card> --stage <key> --node <node> --note "<what>" [--engine <tag>] [--model <name>] [--role <name>] [--dry] - the stage line only, no move
//
// <card>  - "NNN", "card-NNN" or the full code "card-NNN-slug"; the sampling is exact: a short number - only with
//           a single candidate, an ambiguity (several cards under one number) - a refusal with the list
//           of candidates, nothing is written (name the full code); in done/ - already closed, nothing to hand over.
// --to    - where we hand over; the table §7 → the frontmatter fields, the stage key §6:
//             kit     todo        Kit      stage kit      Intent writes: opened the cycle, the card goes to kitting
//             run     in-progress Run      stage exec     Kit writes: the kit is ready, execution
//             intent  review      Intent   stage check    the one who executed writes: the result goes to the check
//             accept  review      Intent   stage accept   Intent writes: the check passed, awaits the human's "yes";
//                                         refused before any write while the epic holds `k:volume` cards in done/Core -
//                                         the cycle closes first (`--to core-close`), the next acceptance goes after
//             close   done        Core     stage close    Intent writes: the human accepted; the file goes to done/
//           Who holds `run` is set by the card's `epic` and `boards.json` v2.0 (`stage_chain` / `owner`):
//           Epic 9 -> "Intent", Epic 7 -> "Run", Epic 3 -> "Kit", Epic 8 -> "Plumb", Epic 10 -> "Executor",
//           other workshops -> their `owner` (Broker/Archivist/Describer/Core/Spec).
// --note  - the "what" in the stage line; without it - an error: an empty stage line says nothing.
// --node  - whose line; by default the node making this handover (see the table; for `intent` - the previous executor).
// --engine - optional engine/harness tag (e.g. claude, gemini, opencode, zcode, dsh); appended as "engine: <tag>"
//           in the stage line when explicit and always added to the card frontmatter `engines: [...]` index.
// --model - optional model identifier appended as "model: <name>" to the stage line note (and spend tail if written).
// --role  - optional role identifier appended as "role: <name>" to the stage line note (and spend tail if written).
// --stage - the stage line by the same call (§6), the key from a closed list of seven
//           (card|approve|kit|exec|check|accept|close); with --to the key must match the target's stage - one call
//           writes one stage line; without --to - the line only: the status and the assignee do not change,
//           --node names whose line it is (the table §7 does not cover a no-move call - no default), the spend
//           and section flags are not accepted. An unknown key or a missing text - a stop before any write.
// The spend (AGENTS.md §3, ECONOMY.md) - the caller writes it right after the node's return; the same call also appends the spend line:
//           --agent-id <id of the call> is required; --duration-ms MS (seconds are rounded) is optional when --agent-id is given (computed
//           from transcript timestamps or cache/ledger fallback, otherwise "unknown s"). N, R and O are read from the call's transcript
//           (via the engine adapter's usage parser); --tokens N - the fallback value: with it the line is written as is, without reading the transcript.
//           No transcript and no --tokens - N, R and O = unknown with the reason in the description, not zero.
//           --cache-read R - otherwise "(cache-read unknown)" with the reason in the description; --turns K - "K turns"; --engine - the engine tag; without it - the engine whose transcripts are the newest (the adapters), otherwise the only adapter.
//           The spend line goes from the `--node` node (the one whose call returned), before the stage line. Without these flags no spend is written.
// The card's sections - by the same call, without a separate file edit:
//           --kit    - the body of the "Kit" zone (six units, AGENTS.md §6); only with --to run: Kit writes the kit at the handover.
//           --result - the body of the "Result" zone; only with --to intent: the executor writes the result at the return to the check.
//           The value "-" reads the text from stdin (multiline text - via a heredoc); otherwise the argument itself is taken. The zone body is replaced
//           whole (when editing the kit after the return - the new kit, not an append). Only one of the two may be "-".
//           --session-spend NNN - only with --to accept|close: by the same call appends the `Intent` spend line over the card
//           (the output of the engine adapter's `card-session-spend.cjs NNN --write`, the line before the stage line); NNN - the number of this same card.
//           The adapters have no script or it gave nothing - an error before any write. No new spend - the line is not written, that is not an error.
// Closing the cycle: node .forma/board/card-move.cjs --to core-close <NNN|card-NNN-slug…> --note "<the grounds>" [--dry] - writes `Core`: on every named
//           card (done, assignee "Core") the line "closed - <the grounds>" in "History" and assignee: null; the rest does not change.
//           An unknown number, a repeat or a card not in done/Core - a stop before any write. The spend and section flags are not accepted here.
// Route gate: a handover to `run` is refused when the card already left execution (review, done) or was
//           never kitted (backlog) - Kit reassembles the assignment first (AGENTS.md section 2, prohibition 12).
//           Legal from the kitting state (Kit holds the card) and from in-progress (the same live call).
// Run-role gate: a handover to `run` is also refused when the prospective `## Kit` carries no valid
//           `Role:` unit naming an existing role profile (guard-run-role.cjs; AGENTS.md section 2, section 6).
//           Non-Epic-7 owner lanes are exempt (no Run); `--allow-no-role` is the named mechanical exception,
//           accepted only with `--to run`.
// Kit-completeness + Broker gates: a handover to `run` (same exemptions, plus `--skip-broker-check`
//           for the Broker check alone) is refused when the prospective `## Kit` misses any of the six
//           units (kit-completeness-gate.cjs), or when the `Model:` unit names an explicit override /
//           external or paid model without a resource-verification trail (`Broker:` line in the kit, or
//           a subscription/registry mark in `Model:`). `--to core-close` reads and prints the tally.cjs
//           summary over the closing cards (or `tally: unknown` when no attempt records are recorded).
// --dry   - show the changes, do not write the file.
// --override - with --to kit only: one pass beyond the used-up attempt budget (§3) - refused without it; with it the pass
//           goes through and writes the "budget override" line into History (prohibition 3: the budget itself never changes silently).
// --gate-hash <hex> - record the readiness criterion's hash explicitly; only after the approval (--stage approve) or with
//           --to run. Without the flag the hash is recorded by itself at those two moments. A supplied hash must match the
//           current criterion - a mismatch is a stop before any write.
// --selftest - the gauges of the card sampling by code, the five-field approval, the executor-only attempt budget,
//           the gate hash and the acceptance volume in the OS temp directory (a dummy board); writes nothing; exit 0 - green.
// Writes `modified` (on `close` - and `completedAt`), appends a line into "History", then checks the board over this card;
// a red check restores the card (and for `close` removes the copy in done/), so a move never leaves a broken state.
// Part of the core: one for all engines, it knows no engine paths.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { makeCli } = require('../dashboard/lib/cli.cjs');
const { cardFiles, parseFrontmatter, frontmatterBlock, zoneHeadingIn, labelsOf, createdDay } = require('../dashboard/lib/card.cjs');
const { cardProblems: routeStageProblems } = require('./checks/route-stage.cjs');
const { checkTransition, checkCardStaysInEpic, cleanCardForRun } = require('../rules/guard-route-transition.cjs');
const { checkKitPlumbLoop } = require('../rules/guard-triggers.cjs');
const { checkRunRole } = require('../rules/guard-run-role.cjs');
const { checkCycleVolume } = require('../rules/guard-cycle-volume.cjs');
const { missingUnits, unitsOf, verifyKitPaths } = require('./checks/kit-completeness-gate.cjs');
const roleQualityGate = require('./checks/role-quality-gate.cjs');
const {
  loadBoardContract,
  matchBoard,
  parseStageSlot,
  isGatewayBoard,
  isCoreContourBoard,
} = require('./checks/board-steward.cjs');
const { normalize } = require('./run-in-card.cjs');
const { checkBoard } = require('./check-board.cjs');
const i18n = require('../i18n/index.cjs');
const { projectFile } = require('../dashboard/lib/fs.cjs');
const { formatSpendLine } = require('../dashboard/spend-line.cjs');
let acquireLock = () => ({ acquired: true });
let releaseLock = () => {};
try {
  ({ acquireLock, releaseLock } = require('../scripts/lease-lock.cjs'));
} catch {
  // minimal test fixtures may copy .forma/board/ without .forma/scripts/lease-lock.cjs
}

const CARD_LOCK_STALE_MS = 30000;
const heldCardLocks = new Set();
process.on('exit', () => {
  for (const lp of heldCardLocks) {
    try { releaseLock(lp, { actor: 'card-move', pid: process.pid }); } catch { /* ignore */ }
  }
  heldCardLocks.clear();
});

function cardLockPathFor(root, cardId) {
  return path.join(root, '.forma', 'dashboard', '.cache', 'locks', `${cardId}.lock`);
}

function acquireCardLockOrExit(cardId) {
  const lp = cardLockPathFor(ROOT, cardId);
  const res = acquireLock(lp, { actor: 'card-move', pid: process.pid, minAgeMs: CARD_LOCK_STALE_MS });
  if (!res.acquired) {
    const who = res.holder ? ` (pid=${res.holder.pid}, actor=${res.holder.actor})` : '';
    console.error(`card-move: card ${cardId} is locked: ${res.reason}${who}`);
    process.exit(res.code || 6);
  }
  heldCardLocks.add(lp);
  return lp;
}

function releaseCardLockSafe(lp) {
  if (!lp) return;
  heldCardLocks.delete(lp);
  releaseLock(lp, { actor: 'card-move', pid: process.pid });
}

const ROOT = path.resolve(__dirname, '..', '..');
const BOARD = path.join(ROOT, '.devtool', 'features');
const msg = (key, params) => i18n.message(key, params, 'ru');

const cli = makeCli();
const { arg, flag } = cli;
const die = cli.die('card-move');

// --help: the invocation reference in the console (the transfer flags by this script's own parser, English only).
const HELP = `
card-move.cjs - hand a card to the next node in one call: the status + the
assignee + the stage line + the board check (AGENTS.md §6-7).

Usage:
  node .forma/board/card-move.cjs <card> --to kit|run|intent|accept|close --note "<what is done>" [flags]
  node .forma/board/card-move.cjs <cards...> --to core-close --note "<the grounds>"
  node .forma/board/card-move.cjs <card> --stage <key> --node <node> --note "<what>"   (the line only, no move)

Flags:
  --to <target>          Where the card goes: kit (todo, Kit; blocked at used-up
                         attempt budget unless --force-budget), run (in-progress,
                         resolved by epic and boards.json v2.0), intent (review,
                         Intent; requires non-empty ## Result or populates "- <note>"
                         when empty, and auto-hydrates Run spend on Epic 7
                         via --agent-id or card-subagent-spend.cjs), accept
                         (review, Intent), close (done, Core), core-close (the
                         cycle closing: several done cards, "closed" lines, the
                         assignee reset to null). accept is refused before
                         any write while the epic already holds k:volume
                         cards in done/Core: the cycle closes first
                         (--to core-close), the next acceptance goes after.
  --note "<text>"        The "what" of the stage line; required on every form.
  --kit "<text>"|-       The body of the "Kit" zone; only with --to run (Kit
                         writes the kit at the handover).
  --result "<text>"|-    The body of the "Result" zone; only with --to intent
                         (the executor writes the result at the return to the
                         check). The value "-" reads the text from stdin
                         (multiline - via a heredoc); only one of --kit and
                         --result may be "-".
  --session-spend <NNN>  The main session's spend line over the card; only
                         with --to accept|close; NNN - this same card's
                         number.
  --stage <key>          The stage key, a closed list of seven:
                         card|approve|kit|exec|check|accept|close; with --to
                         the key must match the target's stage; without --to
                         - the line only: the status and the assignee do not
                         change, --node names whose line it is.
  --node <name>          Whose line; by default the node making the handover
                         (for --to intent - the previous executor).
  --model <name>         Optional model identifier recorded in the stage line
                         note (and spend tail if written); not allowed on
                         core-close.
  --role <name>          Optional role identifier recorded in the stage line
                         note (and spend tail if written); not allowed on
                         core-close.
  --agent-id <id>        The spend line (AGENTS.md §3): call id is required;
                         also used on --to intent (Epic 7) to auto-hydrate
                         Run spend via card-subagent-spend.cjs if absent.
  --duration-ms MS       duration is optional with --agent-id (computed from transcript
  --tokens N             timestamps or cache/ledger fallback, else "unknown s").
                         N, R and O are read from the call's transcript; --tokens N
                         is the manual override.
  --cache-read R         The cache-read tokens; without it - "(cache-read
                         unknown)" with the reason in the description.
  --turns K              The number of turns; --engine <tag> - the engine
                         tag (without it - the newest transcripts).
  --force-budget         With --to kit only: unlock one pass beyond the used-up
                         attempt budget (writes "budget override" into History).
  --override             Alias for --force-budget.
  --gate-hash <hex>      Record the readiness criterion's hash explicitly;
                         only with --stage approve or --to run. Without it
                         the hash is recorded at those moments by itself.
  --allow-partial "<reason>"
                         With --to accept|close only: override the numeric
                         goal-NN closing gate on epic 9/9.x cards while open
                         epic 7 cards remain; writes "exception: goal-partial"
                         into ## History.
  --allow-no-role        With --to run only: the named mechanical exception to
                         the Run-role gate (a valid Role unit in the Kit zone
                         naming an existing profile is otherwise required on Epic 7;
                         non-Epic-7 owner lanes are exempt without it; it also
                         exempts the kit-completeness and Broker gates).
  --skip-broker-check    With --to run only: skip the Broker trail check (an
                         explicit/external Model override otherwise needs a
                         Broker: line or a subscription/registry mark);
                         backward-compatibility for tests only.
  --dry                  Show the changes, do not write the file.
  --selftest             The sampling gauges in the OS temp directory; writes
                         nothing; exit 0 - green.
  --help                 This reference.

The card is "NNN", "card-NNN" or the full "card-NNN-slug"; a short number is
accepted only with a single candidate; a card in done/ - nothing to hand over.
After the write the board check runs over this card; an error on it - exit 1.

Example:
  node .forma/board/card-move.cjs <NNN> --to intent --note "the result goes to the check" --result "<the result text>"
`;
if (flag('help')) { console.log(HELP.trim()); process.exit(0); }

const TARGETS = {
  kit: { status: 'todo', assignee: 'Kit', stage: 'kit', by: 'Intent' },
  run: { status: 'in-progress', assignee: 'Run', stage: 'exec', by: 'Kit' },
  intent: { status: 'review', assignee: 'Intent', stage: 'check', by: 'Run' },
  accept: { status: 'review', assignee: 'Intent', stage: 'accept', by: 'Intent' },
  close: { status: 'done', assignee: 'Core', stage: 'close', by: 'Intent' },
};
// The stage keys of §6 card-and-board.md - the same closed list the route-stage check keeps; --stage takes no others.
const STAGE_KEYS = ['card', 'approve', 'kit', 'exec', 'check', 'accept', 'close'];

// One frontmatter field by key, whole-value; no field - a stop (fail-closed), shared by both call forms.
const setField = (src, key, val) => {
  const re = new RegExp('^' + key + ':.*$', 'm');
  if (!re.test(src)) die(msg('board.card-move.no_field', { key }));
  return src.replace(re, `${key}: ${val}`);
};
// Auto-maintained frontmatter `engines: [...]` index of harnesses that worked on the card.
// Strictly edits inside the opening `--- ... ---` block, preserves existing entries and order, never duplicates.
const ENGINE_TAG_RE = /^[a-z][\w-]*$/;
function upsertEnginesField(src, rawTag) {
  const tag = String(rawTag || '').trim().toLowerCase();
  if (!tag || !ENGINE_TAG_RE.test(tag)) return src;
  const fmRe = /^---\r?\n([\s\S]*?)\r?\n---/;
  const m = fmRe.exec(src);
  if (!m) return src;
  const block = m[1];
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const lineRe = /^engines:\s*\[([^\]]*)\]\s*$/m;
  const lm = lineRe.exec(block);
  let nextBlock;
  if (lm) {
    const items = lm[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    if (items.includes(tag)) return src;
    items.push(tag);
    nextBlock = block.replace(lineRe, `engines: [${items.map((x) => `"${x}"`).join(', ')}]`);
  } else {
    nextBlock = block + eol + `engines: ["${tag}"]`;
  }
  return `---${eol}${nextBlock}${eol}---` + src.slice(m[0].length);
}

// The card code: "NNN"|"card-NNN" → the short "card-NNN" (normalize); "card-NNN-slug" → the full code; otherwise null.
function cardCode(word) {
  const s = String(word || '').trim();
  if (/^(?:card-)?\d+$/.test(s)) return normalize(s);
  return /^card-\d+-.+$/.test(s) ? s : null;
}

/** The unified card sampling by code - an exact number, fail-closed under ambiguity:
 *  the full code card-NNN-slug - the exact file name, exactly one; a short number - the exact name or one prefix,
 *  only with a single candidate; two or more - `{ ambiguous: [relative paths] }`, the caller
 *  refuses with the list of candidates before any write. Only reads, writes nothing. */
function resolveCardFiles(root, cid) {
  const cands = /^card-\d+$/.test(cid)
    ? cardFiles(root, (n) => n === cid + '.md' || (n.startsWith(cid + '-') && n.endsWith('.md')))
    : cardFiles(root, (n) => n === cid + '.md');
  if (cands.length === 1) return { file: cands[0] };
  if (cands.length > 1) return { ambiguous: cands.map((f) => path.relative(root, f).replace(/\\/g, '/')) };
  return {};
}

const dieAmbiguous = (cid, rels) =>
  die(msg('board.card-move.ambiguous', { cid, rels: rels.join('\n  ') }));

/** 6b. The dashboard cache invalidation / recalculation at a card update - shared by both call forms. */
function refreshDashboardCache() {
  try {
    const cacheFile = path.join(ROOT, '.forma', 'dashboard', '.cache', 'data.json');
    if (fs.existsSync(cacheFile)) {
      let rebuilt = false;
      const candidates = [
        path.join(ROOT, '.forma', 'dashboard', 'generate.js'),
        path.resolve(__dirname, '../dashboard/generate.js'),
      ];
      for (const genFile of candidates) {
        if (fs.existsSync(genFile)) {
          try {
            const { buildData } = require(genFile);
            const data = buildData(ROOT);
            fs.writeFileSync(cacheFile, JSON.stringify(data, null, 2), 'utf8');
            rebuilt = true;
            break;
          } catch {}
        }
      }
      if (!rebuilt) {
        fs.rmSync(cacheFile, { force: true });
      }
    }
  } catch {}
}

// Resolve a core or engine script without hardcoding any engine directory: check .forma/scripts/ first,
// then each active adapter's sources.scriptsDir via engines.cjs.
function resolveScript(name) {
  const coreCand = path.join(ROOT, '.forma', 'scripts', name);
  if (fs.existsSync(coreCand)) return coreCand;
  try {
    const E = require('../dashboard/lib/engines.cjs');
    for (const a of E.loadAdapters(ROOT)) {
      const sdir = E.sourcesOf(a).scriptsDir;
      if (!sdir) continue;
      const cand = path.join(ROOT, ...String(sdir).split('/'), name);
      if (fs.existsSync(cand)) return cand;
    }
  } catch {}
  return null;
}

// The resources registry refresh at a handover: a detached quiet pass of resources.cjs auto
// (--no-vision on the check, the full pass on accept/core-close); a missing script or a failure
// never breaks the move.
function autoResources(extraArgs) {
  try {
    const script = resolveScript('resources.cjs');
    if (!script) return;
    require('child_process').spawn(process.execPath, [script, 'auto', ...extraArgs], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}

function touchAutoGraphs() {
  try {
    const script = resolveScript('auto-graphs.cjs');
    if (!script) return;
    require('child_process').spawn(process.execPath, [script, 'touch'], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}
function syncBrokerBg() {
  try {
    const script = resolveScript('broker-sync.cjs');
    if (!script) return;
    require('child_process').spawn(process.execPath, [script, '--bg', '--ttl-hours', '12'], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}
function syncArchivistBg(event, cardArg) {
  try {
    const script = resolveScript('archivist-sync.cjs');
    if (!script) return;
    const args = [script, '--bg', '--event', event || 'idle'];
    if (cardArg) args.push('--card', String(cardArg));
    require('child_process').spawn(process.execPath, args, { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}
function runHygieneBg() {
  try {
    const script = resolveScript('hygiene-check.cjs');
    if (!script) return;
    require('child_process').spawn(process.execPath, [script, '--root', ROOT, '--json', '--soft'], { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}

// HEAD exists: a repository before its first commit has no git history for the git-based scans.
function gitHeadExists() {
  try {
    const r = require('child_process').spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
    return r.status === 0;
  } catch { return false; }
}

/** Read the committed version of a card from git HEAD, or null when untracked or HEAD is unborn. */
function readCommittedCardText(root, filePath) {
  if (!gitHeadExists()) return null;
  try {
    const rel = path.relative(root, filePath).replace(/\\/g, '/');
    if (!rel || rel.startsWith('..')) return null;
    const r = require('child_process').spawnSync('git', ['show', 'HEAD:' + rel], {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
    });
    return r.status === 0 ? r.stdout : null;
  } catch {
    return null;
  }
}

/** Enforce boards.json `card_stays_in_epic` against --epic, committed HEAD epic, and prospective writes. */
function enforceCardStaysInEpic({ cardText, filePath, requestedEpic, hasEpicFlag, originalText }) {
  if (hasEpicFlag) {
    const flagGate = checkCardStaysInEpic({
      previousCard: cardText,
      nextEpic: requestedEpic == null ? '' : requestedEpic,
      root: ROOT,
    });
    if (!flagGate.allowed) die(flagGate.reason);
  }
  if (filePath) {
    const headText = readCommittedCardText(ROOT, filePath);
    if (headText) {
      const headGate = checkCardStaysInEpic({
        previousCard: headText,
        nextCard: cardText,
        root: ROOT,
      });
      if (!headGate.allowed) die(headGate.reason);
    }
  }
  if (originalText != null && cardText != null) {
    const writeGate = checkCardStaysInEpic({
      previousCard: originalText,
      nextCard: cardText,
      root: ROOT,
    });
    if (!writeGate.allowed) die(writeGate.reason);
  }
}

// The board check over the written card(s); while HEAD is unborn the git snapshot has no subject,
// so a git fall of the scan is a skip, not a failed handover (the first commit is the human's).
function boardCheck(onlyCard) {
  try {
    return onlyCard ? checkBoard(ROOT, { onlyCard }) : checkBoard(ROOT);
  } catch (e) {
    if (!gitHeadExists()) return [];
    throw e;
  }
}

// ---- --selftest: the sampling gauges in the OS temp directory (after the model of goal-freeze.cjs) -----------

function selftest() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, 'card-move-'));
  const results = [];
  const check = (name, cond) => results.push({ ok: !!cond, name });
  // the fixture codes are assembled on the fly (the dynamic fixture-code convention): a literal card-NNN in a clean zone flags the scanner
  const probe = (n) => ['card', String(n)].join('-');
  const LIVE = probe(901) + '-zhivaya-proba', DONE = probe(901) + '-zakrytaya-proba', UNIQUE = probe(902) + '-unikalnaya-proba';
  const mk = (name) => `---\nid: "${name}"\nstatus: "todo"\n---\n\n# ${name}\n\n## Task\na sampling probe.\n\n## History\n\n## Result\n`;
  const board = path.join(dir, '.devtool', 'features');
  const snap = () => [board, path.join(board, 'done')].flatMap((d) => fs.existsSync(d)
    ? fs.readdirSync(d).filter((n) => n.endsWith('.md')).map((n) => n + ':' + fs.readFileSync(path.join(d, n), 'utf8')) : []).join('#');
  try {
    fs.mkdirSync(path.join(board, 'done'), { recursive: true });
    fs.writeFileSync(path.join(board, LIVE + '.md'), mk(LIVE));
    fs.writeFileSync(path.join(board, 'done', DONE + '.md'), mk(DONE));
    fs.writeFileSync(path.join(board, UNIQUE + '.md'), mk(UNIQUE));
    // (a) the full code resolves among prefix-colliding names
    const ra = resolveCardFiles(dir, DONE);
    check('(a) the full code with a number collision - exactly the done file', !!ra.file && path.basename(ra.file, '.md') === DONE);
    const ra2 = resolveCardFiles(dir, LIVE);
    check('(a) the full code alive - exactly the live file', !!ra2.file && path.basename(ra2.file, '.md') === LIVE);
    // (b) a short number with two candidates - a refusal with the list
    const rb = resolveCardFiles(dir, probe(901));
    check('(b) a short number under a collision - a refusal with the list', !!rb.ambiguous && rb.ambiguous.length === 2);
    check('(b) the list holds both paths - the live one and done', !!rb.ambiguous && rb.ambiguous.some((p) => p.endsWith(LIVE + '.md')) && rb.ambiguous.some((p) => p.endsWith(DONE + '.md')));
    // (c) a unique short number - resolves as before
    const rv = resolveCardFiles(dir, probe(902));
    check('(c) a short unique one resolves', !!rv.file && path.basename(rv.file, '.md') === UNIQUE);
    // (d) the refusal writes nothing
    const before = snap();
    resolveCardFiles(dir, probe(901));
    check('(d) the refusal writes nothing - the dummy board unchanged', snap() === before);
    // (e) an unknown number - an empty sampling (the call dies "not on the board")
    const rd = resolveCardFiles(dir, probe(500));
    check('(e) an unknown number - no candidates', !rd.file && !rd.ambiguous);
    // (f) the five-field approval (boards.json v2.0 approval_mode & direct spec:intent entry into Epic 7).
    const { boards: fBoards } = loadBoardContract(dir);
    const fByNum = (n) => fBoards.find((b) => b.number === n);
    const day = new Date().toISOString().slice(0, 10);
    const apprHist = '- `Intent`, ' + day + ': the human approved the five fields - the route is unlocked.\n';
    check('(f) Epic 9 (human_required) requires five-field approval', requiresFiveFieldApproval({ board: fByNum(9), status: 'backlog', assignee: 'Intent', to: 'run' }) === true);
    check('(f) Epic 1 (human_required) requires five-field approval', requiresFiveFieldApproval({ board: fByNum(1), status: 'backlog', assignee: 'Intent', to: 'kit' }) === true);
    check('(f) Epic 7 direct spec:intent (backlog/Intent) requires five-field approval', requiresFiveFieldApproval({ board: fByNum(7), status: 'backlog', assignee: 'Intent', to: 'run' }) === true);
    check('(f) Epic 7 Spec entry (backlog/Spec) does not require five-field approval', requiresFiveFieldApproval({ board: fByNum(7), status: 'backlog', assignee: 'Spec', to: 'run' }) === false);
    check('(f) Epic 7 Kit handover (todo/Kit) does not require five-field approval', requiresFiveFieldApproval({ board: fByNum(7), status: 'todo', assignee: 'Kit', to: 'run' }) === false);
    check('(f) Epic 10 (core_only) and Epic 3 (gateway_no_human) do not require five-field approval',
      requiresFiveFieldApproval({ board: fByNum(10), status: 'backlog', assignee: 'Core', to: 'run' }) === false
      && requiresFiveFieldApproval({ board: fByNum(3), status: 'backlog', assignee: 'Plumb', to: 'run' }) === false);
    check('(f) hasFiveFieldApproval detects approval line and rejects empty history', hasFiveFieldApproval(apprHist) === true && hasFiveFieldApproval('') === false);
    // (g) the attempt budget (§3): only the executor's lines count, the Task field parses, the gate blocks and lets through
    const mkHist = (m) => Array.from({ length: m }, (_, i) => '- `Run`, ' + day + ': attempt, 100 tokens (10 cache-read), 5 s, "id-' + i + '" - a pass.').join('\n');
    const mixed = mkHist(2) + '\n- `Kit`, ' + day + ': attempt, 100 tokens (10 cache-read), 5 s, "id-k" - a pass.'
      + '\n- `Plumb`, ' + day + ': attempt, 100 tokens (10 cache-read), 5 s, "id-p" - a reading.'
      + '\n- `Kit`, ' + day + ': stage kit - x.';
    check('(g) the executor attempts are counted', attemptsIn(mixed, 'Run') === 2);
    check('(g) another node\'s passes are not the executor\'s attempts', attemptsIn(mixed, 'Kit') === 1);
    check('(g) the fixture holds four attempt lines in all', attemptsIn(mixed) === 4);
    check('(g) the executor follows boards.json v2.0 epic (Epic 3 -> Kit, Epic 7 -> Run, Epic 9 -> Intent, Epic 10 -> Executor)',
      executorOf(fByNum(3)) === 'Kit' && executorOf(fByNum(7)) === 'Run' && executorOf(fByNum(9)) === 'Intent' && executorOf(fByNum(10)) === 'Executor');
    check('(g) the budget is parsed from the Task row', budgetOf('901 · tooling | a probe | check: true | 2 | core') === 2);
    check('(g) no number in the budget field - no gate', budgetOf('901 · tooling | a probe | check: true | core') === null);
    check('(g) the gate blocks at the budget', budgetGate({ attempts: 2, budget: 2 }) === 'block');
    check('(g) the gate passes under the budget', budgetGate({ attempts: 1, budget: 2 }) === 'pass');
    check('(g) no budget declared - no gate', budgetGate({ attempts: 9, budget: null }) === 'pass');
    // (h) the gate hash: stable for one criterion, different for another, none without five fields
    const gh = gateHashOf('901 · tooling | a probe | check: true | 2 | core');
    const gh2 = gateHashOf('901 · tooling | a probe | check: false | 2 | core');
    check('(h) the gate hash is recorded', !!gh && /^[a-f0-9]{16}$/.test(gh.hash));
    check('(h) a changed criterion has another hash', !!gh && !!gh2 && gh.hash !== gh2.hash);
    check('(h) no five fields - no gate hash', gateHashOf('901 · tooling | a probe') === null);
    check('(h) the last recorded hash wins', lastGateHash('- `Kit`, ' + day + ': x (gate-hash: aaaaaaaa)\n- `Intent`, ' + day + ': y (gate-hash: bbbbbbbb)') === 'bbbbbbbb');
    // (i) the pre-write gate: the prospective stage must fit the prospective status
    const probeText = (status, st) => '---\nstatus: "' + status + '"\nepic: "7. Production channels"\n---\n- `Intent`, ' + day + ': stage ' + st + '.';
    check('(i) the pre-write gate catches a stage/status mismatch', routeStageProblems('probe.md', probeText('review', 'approve')).length === 1);
    check('(i) the pre-write gate passes a matching stage', routeStageProblems('probe.md', probeText('review', 'accept')).length === 0);
    // (j) the epic volume at acceptance (§3, `k:volume`): the done/Core counter per epic and the acceptance stop
    const vroot = path.join(dir, 'volume');
    const vboard = path.join(vroot, '.devtool', 'features');
    const vDone = path.join(vboard, 'done');
    fs.mkdirSync(vDone, { recursive: true });
    const mkVol = (n, epic, status, assignee) => '---\nid: "' + n + '"\nstatus: "' + status + '"\nassignee: "' + assignee + '"\nepic: "' + epic + '"\n---\n\n# ' + n + '\n\n## Task\na volume probe.\n\n## History\n\n## Result\n';
    for (let i = 0; i < 25; i++) fs.writeFileSync(path.join(vDone, probe(920) + '-vol-' + i + '.md'), mkVol(probe(920) + '-vol-' + i, 'lane-a', 'done', 'Core'));
    const vClosed = probe(921) + '-vol-closed';
    fs.writeFileSync(path.join(vDone, vClosed + '.md'), mkVol(vClosed, 'lane-a', 'done', 'null'));
    fs.writeFileSync(path.join(vboard, probe(922) + '-vol-live.md'), mkVol(probe(922) + '-vol-live', 'lane-a', 'review', 'Intent'));
    const vOther = probe(923) + '-vol-other';
    fs.writeFileSync(path.join(vDone, vOther + '.md'), mkVol(vOther, 'lane-b', 'done', 'Core'));
    check('(j) the counter reads only the epic\'s done/Core cards', doneCoreCount(vDone, 'lane-a') === 25);
    check('(j) a closed cycle (assignee null) is not counted', doneCoreCount(vDone, 'lane-a') === 25 && fs.existsSync(path.join(vDone, vClosed + '.md')));
    check('(j) a live card of the epic is not counted', fs.existsSync(path.join(vboard, probe(922) + '-vol-live.md')) && doneCoreCount(vDone, 'lane-a') === 25);
    check('(j) another epic counts on its own', doneCoreCount(vDone, 'lane-b') === 1);
    check('(j) at the threshold the acceptance is blocked', acceptVolumeGate({ count: 25, volume: 25 }) === 'block');
    check('(j) over the threshold the acceptance is blocked', acceptVolumeGate({ count: 26, volume: 25 }) === 'block');
    check('(j) under the threshold the acceptance passes', acceptVolumeGate({ count: 24, volume: 25 }) === 'pass');
    check('(j) no declared threshold - no gate', acceptVolumeGate({ count: 99, volume: null }) === 'pass');
    // (k) the kit-completeness + Broker gates on `--to run` (non-Epic-7 lanes and --allow-no-role exempt at the call site)
    const fullKit = ['Role: `run-probe`', 'Skill: probe', 'Tool: node', 'Access: local', 'Data: card', 'Model: internal, standard'].join('\n');
    check('(k) a full kit has no missing units', kitGateProblems(fullKit).length === 0);
    check('(k) a missing Model unit is named', kitGateProblems(fullKit.split('\n').filter((l) => !/^Model:/.test(l)).join('\n')).join() === 'Model');
    check('(k) an empty kit misses all six units', kitGateProblems('').length === 6);
    const explicitKit = fullKit.replace('Model: internal, standard', 'Model: `provider/some-model` (channel: bridge)');
    check('(k) an explicit external Model without a trail is denied', brokerGateCheck(explicitKit).decision === 'deny');
    check('(k) a Broker: line is the trail', brokerGateCheck(explicitKit + '\nBroker: verified against the registry').decision === 'allow');
    check('(k) an OpenCode subscription mark in Model is the trail', brokerGateCheck(fullKit.replace('Model: internal, standard', 'Model: `opencode-go/some-model` (\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430 OpenCode Go)')).decision === 'allow');
    check('(k) a plain tier Model needs no trail', brokerGateCheck(fullKit.replace('Model: internal, standard', 'Model: text, sonnet, medium')).decision === 'allow');
    check('(k) --skip-broker-check allows an explicit Model', brokerGateCheck(explicitKit, { skip: true }).decision === 'allow');
    // (l) the stage line carries a time (HH:MM) and stays readable by the stage parsers; an old line without a
    //     time still parses - the time is optional for route-stage.cjs and cycle-report.cjs.
    const sl = stageLine('Kit', day + 'T08:30:45.123Z', 'exec', 'the kit is ready');
    check('(l) a new stage line carries HH:MM', sl === `- \`Kit\`, ${day} 08:30: stage exec — the kit is ready.`);
    const rsCard = (ln) => '---\nstatus: "in-progress"\nepic: "7. Production channels"\n---\n' + ln;
    check('(l) route-stage reads a timed stage line', routeStageProblems('probe.md', rsCard(sl)).length === 0);
    check('(l) route-stage reads an untimed stage line', routeStageProblems('probe.md', rsCard('- `Kit`, ' + day + ': stage exec — the kit is ready.')).length === 0);
    const { lastStage } = require('./cycle-report.cjs');
    check('(l) cycle-report reads a timed stage line', /: stage exec — the kit is ready\.$/.test(lastStage('## History\n' + sl + '\n') || ''));
    check('(l) cycle-report reads an untimed stage line', /: stage exec — the kit is ready\.$/.test(lastStage('## History\n- `Kit`, ' + day + ': stage exec — the kit is ready.\n') || ''));
    // (m) Epic 7 direct entry from Intent/Spec with kit, stage-skip prevention on Epic 7, and Plumb not called marker
    check('(m) Epic 7 from Intent with kit is allowed', checkTransition({ to: 'run', status: 'backlog', assignee: 'Intent', epic: '7. Production channels', hasKit: true }).allowed === true);
    check('(m) Epic 7 from Intent without kit is blocked', checkTransition({ to: 'run', status: 'backlog', assignee: 'Intent', epic: '7. Production channels', hasKit: false }).allowed === false);
    check('(m) Epic 7 queued direct-run todo/Run with kit is allowed', checkTransition({ to: 'run', status: 'todo', assignee: 'Run', epic: '7. Production channels', hasKit: true }).allowed === true);
    check('(m) Epic 7 queued todo/Run without kit is blocked', checkTransition({ to: 'run', status: 'todo', assignee: 'Run', epic: '7. Production channels', hasKit: false }).allowed === false);
    check('(m) stage skip accept from backlog on Epic 7 is blocked', checkTransition({ to: 'accept', status: 'backlog', assignee: 'Spec', epic: '7. Production channels' }).allowed === false);
    check('(m) stage skip close from todo on Epic 7 is blocked', checkTransition({ to: 'close', status: 'todo', assignee: 'Kit', epic: '7. Production channels' }).allowed === false);
    check('(m) Plumb with HH:MM satisfies hasPlumbReading', hasPlumbReading('- `Plumb`, ' + day + ' 10:00: jev — role x.'));
    check('(m) Plumb not called satisfies hasPlumbReading', hasPlumbReading('- `Spec`, ' + day + ' 10:00: stage card — Plumb not called.'));
    // (n) per-card lease-lock: live PID blocks, dead PID is reclaimed immediately
    const lockProbePath = cardLockPathFor(dir, UNIQUE);
    fs.mkdirSync(path.dirname(lockProbePath), { recursive: true });
    fs.writeFileSync(lockProbePath, `other-actor\t${process.pid}\t1\t1\n`, 'utf8');
    const liveLockTry = acquireLock(lockProbePath, { actor: 'card-move', pid: process.pid, minAgeMs: CARD_LOCK_STALE_MS });
    check('(n) per-card lock blocks when held by live PID', liveLockTry.acquired === false && liveLockTry.code === 6);
    fs.unlinkSync(lockProbePath);
    const { isPidAlive } = require('../scripts/lease-lock.cjs');
    let deadProbePid = 999999;
    while (isPidAlive(deadProbePid)) deadProbePid -= 1;
    const nowProbe = Date.now();
    fs.writeFileSync(lockProbePath, `dead-actor\t${deadProbePid}\t${nowProbe}\t${nowProbe}\n`, 'utf8');
    const deadLockTry = acquireLock(lockProbePath, { actor: 'card-move', pid: process.pid, minAgeMs: CARD_LOCK_STALE_MS });
    check('(n) per-card lock reclaims dead PID immediately', deadLockTry.acquired === true && deadLockTry.reclaimed === true);
    releaseLock(lockProbePath, { actor: 'card-move', pid: process.pid });
    // (o) --to intent non-empty Result gate + auto-fill from --note, and Attempt budget / Russian budget parsing
    check('(o) placeholder Result is rejected by hasRealResultContent', !hasRealResultContent('') && !hasRealResultContent('\u2014') && !hasRealResultContent('<!-- pending -->\nTBD'));
    check('(o) real Result is accepted by hasRealResultContent', hasRealResultContent('- Added feature X'));
    const autoRes = resolveResultOnIntent({ existingResult: '\u2014', resultBody: null, note: 'Added feature X' });
    check('(o) empty Result auto-populates from --note', autoRes.ok === true && autoRes.autoFilled === true && autoRes.resultBody === '- Added feature X');
    const emptyBoth = resolveResultOnIntent({ existingResult: '<!-- comment -->', resultBody: null, note: 'TBD' });
    check('(o) empty Result + placeholder note is refused', emptyBoth.ok === false);
    const keepRes = resolveResultOnIntent({ existingResult: 'Existing result', resultBody: null, note: 'ignored' });
    check('(o) existing real Result is kept', keepRes.ok === true && keepRes.autoFilled === false && keepRes.resultBody === null);
    check('(o) Attempt budget key parses in EN and RU', budgetOf('Attempt budget: 2') === 2 && budgetOf('\u0411\u044e\u0434\u0436\u0435\u0442 \u043f\u043e\u043f\u044b\u0442\u043e\u043a: 3') === 3);
    // (p) strict stageLine HH:MM enforcement and --model/--role metadata formatting
    let threwDateOnly = false;
    try { stageLine('Kit', day, 'exec', 'no time'); } catch { threwDateOnly = true; }
    let threwEmptyIso = false;
    try { stageLine('Kit', '', 'exec', 'empty'); } catch { threwEmptyIso = true; }
    let threwBadTime = false;
    try { stageLine('Kit', day + 'T25:99:00Z', 'exec', 'bad time'); } catch { threwBadTime = true; }
    const slSpace = stageLine('Kit', day + ' 09:15', 'exec', 'space stamp');
    const mtBoth = metaTag('provider/model-1', 'run-code');
    const mtModel = metaTag('sonnet', null);
    const mtRole = metaTag(null, 'run-code');
    const mtEng = metaTag('glm-5.3-flash', 'run-code', 'zcode');
    const mtNone = metaTag(null, null);
    const slMeta = stageLine('Kit', day + 'T08:30:00Z', 'exec', appendMeta('ready.', mtBoth));
    const fmSample = '---\nid: "card-001"\nstatus: "todo"\nlabels: ["goal-x"]\n---\n# card-001\n';
    const fmEng1 = upsertEnginesField(fmSample, 'gemini');
    const fmEng2 = upsertEnginesField(fmEng1, 'zcode');
    const fmEng3 = upsertEnginesField(fmEng2, 'gemini');
    check('(p) stageLine rejects date-only ISO without HH:MM', threwDateOnly);
    check('(p) stageLine rejects empty timestamp', threwEmptyIso);
    check('(p) stageLine rejects out-of-range HH:MM', threwBadTime);
    check('(p) stageLine accepts YYYY-MM-DD HH:MM', slSpace === `- \`Kit\`, ${day} 09:15: stage exec — space stamp.`);
    check('(p) metaTag formats both, model-only, role-only, engine+model+role, and empty',
      mtBoth === 'model: provider/model-1, role: run-code' && mtModel === 'model: sonnet' && mtRole === 'role: run-code'
      && mtEng === 'engine: zcode, model: glm-5.3-flash, role: run-code' && mtNone === '');
    check('(p) upsertEnginesField inserts, appends uniquely, and stays inside frontmatter',
      /^engines: \["gemini"\]$/m.test(fmEng1) && /^engines: \["gemini", "zcode"\]$/m.test(fmEng2) && fmEng3 === fmEng2);
    check('(p) appendMeta places tag before trailing period in stageLine',
      slMeta === `- \`Kit\`, ${day} 08:30: stage exec — ready (model: provider/model-1, role: run-code).`);
    check('(p) appendMeta leaves text unchanged when meta is empty', appendMeta('ready.', '') === 'ready.');
    check('(p) MODEL_RE and ROLE_RE validate allowed and disallowed characters',
      MODEL_RE.test('provider/model-1:latest@v2$fast') && !MODEL_RE.test('bad model') && !MODEL_RE.test('bad`model') && !MODEL_RE.test('a\u2014b')
      && ROLE_RE.test('run-code_v1.2') && !ROLE_RE.test('provider/role') && !ROLE_RE.test('bad role'));
    // (q) boards.json v2.0 contract: 10-epic executor resolution, Epic 3 role-quality exit gate,
    //     short gateways (Epics 3 & 8), Core service contours (Epics 2, 4, 10), Epic 5 Core slots, Epic 7 Run.
    const { boards: v2Boards } = loadBoardContract(dir);
    const bByNum = (n) => v2Boards.find((b) => b.number === n);
    check('(q) resolveBoardExecutor maps native 10-epic boards to their run:<executor>',
      resolveBoardExecutor(bByNum(1)) === 'Broker'
      && resolveBoardExecutor(bByNum(2)) === 'Archivist'
      && resolveBoardExecutor(bByNum(3)) === 'Kit'
      && resolveBoardExecutor(bByNum(4)) === 'Describer'
      && resolveBoardExecutor(bByNum(5)) === 'Core'
      && resolveBoardExecutor(bByNum(6)) === 'Spec'
      && resolveBoardExecutor(bByNum(7)) === 'Run'
      && resolveBoardExecutor(bByNum(8)) === 'Plumb'
      && resolveBoardExecutor(bByNum(9)) === 'Intent'
      && resolveBoardExecutor(bByNum(10)) === 'Executor');
    const qRoot = path.join(dir, 'v2-contract');
    const qCanon = path.join(qRoot, '.forma', 'protocol', 'skills', 'forma', 'core', 'agents-canon', 'run');
    fs.mkdirSync(qCanon, { recursive: true });
    fs.writeFileSync(path.join(qCanon, 'run-v2-good.md'), [
      '---', 'name: run-v2-good', 'description: Valid v2 test role', 'model: claude-sonnet-5-5',
      'effort: medium', 'tier: standard', 'tools: Read, Edit', '---', '# run-v2-good', '',
      'Handles deterministic v2 contract probes in the isolated temp workspace.', '',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(qCanon, 'run-v2-bad.md'), '---\nname: run-v2-bad\n---\n# bad\n', 'utf8');
    const qGood = checkBoardContractMove({
      board: bByNum(3), to: 'run', status: 'todo', assignee: 'Kit',
      history: '- `Kit`, ' + day + ': role created: run-v2-good - agents-canon/run/run-v2-good.md',
      root: qRoot, allowNoRole: false,
    });
    const qBad = checkBoardContractMove({
      board: bByNum(3), to: 'run', status: 'todo', assignee: 'Kit',
      history: '- `Kit`, ' + day + ': role created: run-v2-bad - agents-canon/run/run-v2-bad.md',
      root: qRoot, allowNoRole: false,
    });
    const qGwAccept = checkBoardContractMove({
      board: bByNum(8), to: 'accept', status: 'in-progress', assignee: 'Plumb',
      history: '', root: qRoot, allowNoRole: false,
    });
    const qCoreOnlyAccept = checkBoardContractMove({
      board: bByNum(10), to: 'accept', status: 'in-progress', assignee: 'Executor',
      history: '', root: qRoot, allowNoRole: false,
    });
    const qCoreOnlyClose = checkBoardContractMove({
      board: bByNum(10), to: 'close', status: 'in-progress', assignee: 'Executor',
      history: '', root: qRoot, allowNoRole: false,
    });
    check('(q) Epic 3 role-quality exit gate allows valid role', qGood.allowed === true);
    check('(q) Epic 3 role-quality exit gate blocks malformed role', qBad.allowed === false && /role-quality-gate/.test(qBad.reason));
    check('(q) short gateway Epic 8 denies --to accept (no intent/human/core)', qGwAccept.allowed === false);
    check('(q) core_only Epic 10 denies --to accept and allows --to close under Core', qCoreOnlyAccept.allowed === false && qCoreOnlyClose.allowed === true);
    const failed = results.filter((r) => !r.ok);
    console.log((failed.length ? '✗ ' : '✓ ') + (failed.length
      ? 'mismatch: ' + failed.map((r) => r.name).join('; ')
      : 'the gauges green, ' + results.length + ' probes: the exact sampling, the five-field approval by boards.json v2.0, the executor-only attempt budget, the gate hash, the pre-write gate, the acceptance volume, the kit-completeness and Broker gates'));
    return failed.length === 0;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
/** The body of a zone by its key: from under the heading line to the next `## ` heading - the same
 *  slice the History appends use; localized headings are resolved by the dictionary (zoneHeadingIn). */
function zoneText(src, key) {
  const zh = zoneHeadingIn(src, key);
  if (!zh) return '';
  const ls = src.split('\n');
  const at = ls.findIndex((l) => l.replace(/\r$/, '') === '## ' + zh);
  if (at < 0) return '';
  let end = ls.length;
  for (let k = at + 1; k < ls.length; k++) if (ls[k].startsWith('## ')) { end = k; break; }
  return ls.slice(at + 1, end).join('\n');
}
const STAGE_ISO_RE = /^(\d{4}-\d{2}-\d{2})[T ]((?:[01]\d|2[0-3]):[0-5]\d)(?::\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const MODEL_RE = /^[A-Za-z0-9._/:@$-]+$/;
const ROLE_RE = /^[A-Za-z0-9._-]+$/;
const metaTag = (model, role, engine) => [engine ? 'engine: ' + engine : '', model ? 'model: ' + model : '', role ? 'role: ' + role : ''].filter(Boolean).join(', ');
function appendMeta(text, meta) {
  if (!meta) return text;
  const trimmed = String(text).replace(/\s+$/, '');
  const hasDot = trimmed.endsWith('.');
  const base = hasDot ? trimmed.slice(0, -1).replace(/\s+$/, '') : trimmed;
  return hasDot ? `${base} (${meta}).` : `${base} (${meta})`;
}
function validateMetaArg(flagName, value, present, re) {
  if (!present) return null;
  if (value == null || !String(value).trim()) die(`--${flagName} requires a non-empty value`);
  const s = String(value);
  if (!re.test(s)) die(`--${flagName} contains invalid characters: ${s}`);
  return s;
}
/** The stage line of History: `- `Node`, YYYY-MM-DD HH:MM: stage <key> — <note>` (§6). Strictly requires
 *  YYYY-MM-DD HH:MM (or ISO YYYY-MM-DDTHH:MM...); older untimed lines still parse in stage readers
 *  (route-stage.cjs, cycle-report.cjs). */
function stageLine(node, iso, key, note) {
  const m = typeof iso === 'string' ? STAGE_ISO_RE.exec(iso) : null;
  if (!m) throw new Error(`stageLine requires YYYY-MM-DD HH:MM (or ISO YYYY-MM-DDTHH:MM...) timestamp, got: ${String(iso)}`);
  const when = `${m[1]} ${m[2]}`;
  return `- \`${node}\`, ${when}: stage ${key} — ${note.replace(/\.?\s*$/, '.')}`;
}
const EXEC_NAME_MAP = {
  intent: 'Intent', spec: 'Spec', kit: 'Kit', run: 'Run', core: 'Core',
  broker: 'Broker', archivist: 'Archivist', describer: 'Describer', plumb: 'Plumb', executor: 'Executor',
};
/** Resolve the run-stage executor strictly from boards.json v2.0 (stage_chain / owner). */
function resolveBoardExecutor(board) {
  if (board && Array.isArray(board.stage_chain)) {
    for (const slot of board.stage_chain) {
      const parsed = parseStageSlot(slot);
      if (parsed.stage === 'run' && parsed.executors.length) {
        const key = parsed.executors[0];
        if (EXEC_NAME_MAP[key]) return EXEC_NAME_MAP[key];
      }
    }
  }
  if (board && board.owner) return String(board.owner);
  return 'Run';
}
/** True when five-field human approval is required by boards.json v2.0 approval_mode or direct spec:intent entry into Epic 7. */
function requiresFiveFieldApproval({ board, status, assignee, to } = {}) {
  if (!board) return false;
  if (board.approval_mode === 'human_required') return true;
  if (board.number === 7 && String(assignee || '') === 'Intent' && (to === 'run' || to === 'kit') && status === 'backlog') {
    return true;
  }
  return false;
}
function hasFiveFieldApproval(histBody) {
  const approvalRe = new RegExp('(?:stage\\s+approve\\b|' + i18n.alt('hist.approved') + ')', 'i');
  return approvalRe.test(String(histBody || ''));
}
/** Enforce boards.json v2.0 contract rules (Epic 3 role-quality exit gate, short gateways, Core contours). */
function checkBoardContractMove({ board, to, history, root, allowNoRole } = {}) {
  // 1. Constructive role-quality exit gate on Epic 3 Kit exit (and any card carrying role created/extended markers).
  if (!allowNoRole && ['run', 'intent', 'accept', 'close'].includes(to)) {
    const markers = roleQualityGate.extractRoleDeltaMarkers(history || '');
    if (markers.length && root) {
      const catalogEntries = roleQualityGate.collectCatalogRoles(root);
      const checked = new Set();
      for (const mk of markers) {
        if (checked.has(mk.role)) continue;
        checked.add(mk.role);
        const roleFile = roleQualityGate.findRoleFileInCatalog(root, mk.role);
        if (!roleFile) {
          return {
            allowed: false,
            reason: 'role-quality-gate blocked handover to ' + to + ': role ' + mk.action + ' "' + mk.role
              + '" has no profile ' + mk.role + '.md in catalog',
          };
        }
        const verdict = roleQualityGate.validateRoleFile(roleFile, {
          root,
          expectedName: mk.role,
          catalogEntries,
          strictNoShadow: mk.action === 'created',
        });
        if (!verdict.ok) {
          return {
            allowed: false,
            reason: 'role-quality-gate blocked handover to ' + to + ' for role "' + mk.role + '": '
              + verdict.findings.join('; '),
          };
        }
      }
    }
  }
  // 2. Native v2.0 contour rules by boards.json.
  if (board) {
    if (isGatewayBoard(board) && to === 'accept') {
      return {
        allowed: false,
        reason: 'gateway epic ' + board.number + ' (' + board.owner + ', ' + board.approval_mode
          + ') has no intent/human/core stages; --to accept is not allowed (return_target: '
          + JSON.stringify(board.return_target) + ')',
      };
    }
    if (board.approval_mode === 'core_only' && to === 'accept') {
      return {
        allowed: false,
        reason: 'service contour epic ' + board.number + ' (' + board.owner + ', core_only) runs under Core without human accept; use --to close',
      };
    }
  }
  return { allowed: true };
}
/** The executor by boards.json v2.0 contract (Epic 9 -> Intent, Epic 7 -> Run, Epic 3 -> Kit, Epic 8 -> Plumb, Epic 10 -> Executor, else owner). */
function executorOf(boardOrLabels, maybeBoard = null) {
  const board = (maybeBoard && typeof maybeBoard === 'object')
    ? maybeBoard
    : (boardOrLabels && typeof boardOrLabels === 'object' && !Array.isArray(boardOrLabels) ? boardOrLabels : null);
  return resolveBoardExecutor(board);
}
/** The attempt lines of a History zone: `- ` + "Node" + `, YYYY-MM-DD: attempt, ...` - one pass of a task each (§3).
 *  With a node - only that executor's passes; Plumb readings and other nodes' lines are not the card's attempts. */
function attemptsIn(hist, node = null) {
  const re = /^\s*-\s*`(\w+)`,\s*\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?:\s*attempt,/;
  return String(hist).split('\n').filter((l) => {
    const m = l.match(re);
    return m && (!node || m[1] === node);
  }).length;
}
/** The attempt budget: the 4th field of the Task row (`N · kind | what | criterion | budget | next`) or an explicit Attempt budget line. */
function budgetOf(task) {
  const src = String(task || '');
  const row = src.split('\n').map((s) => s.trim()).find((l) => l && !l.startsWith('#') && l.includes('|'));
  if (row) {
    const f = row.split('|').map((s) => s.trim());
    if (f.length >= 4 && /^\d+$/.test(f[3])) return Number(f[3]);
  }
  const kv = src.match(/(?:Attempt\s+budget|\u0411\u044e\u0434\u0436\u0435\u0442\s+\u043f\u043e\u043f\u044b\u0442\u043e\u043a)\s*[:=]\s*(\d+)/i);
  return kv ? Number(kv[1]) : null;
}
const RESULT_PLACEHOLDER_RE = /^(?:[-\u2014\u2013]+|\.{2,}|\u2026+|tbd|todo|n\/a|none|placeholder|\u043f\u0443\u0441\u0442\u043e|\u043d\u0435\u0442)$/i;
/** True when a Result body or note holds real content (not empty, HTML comment, or placeholder). */
function hasRealResultContent(text) {
  const stripped = String(text || '').replace(/<!--[\s\S]*?-->/g, '');
  const lines = stripped.split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-*]\s+/, '').trim())
    .filter(Boolean);
  return lines.some((l) => !RESULT_PLACEHOLDER_RE.test(l));
}
/** Validate or constructively populate ## Result on `--to intent`. */
function resolveResultOnIntent({ existingResult, resultBody, note }) {
  if (resultBody != null) {
    if (!hasRealResultContent(resultBody)) return { ok: false, reason: msg('board.card-move.result_empty_on_intent') };
    return { ok: true, resultBody, autoFilled: false };
  }
  if (hasRealResultContent(existingResult)) return { ok: true, resultBody: null, autoFilled: false };
  const cleanNote = String(note || '').trim();
  if (!hasRealResultContent(cleanNote)) return { ok: false, reason: msg('board.card-move.result_empty_on_intent') };
  return { ok: true, resultBody: '- ' + cleanNote.replace(/^-\s+/, ''), autoFilled: true };
}
/** True when ## History already carries at least one `Run` attempt spend line. */
function hasRunSpendLine(hist) {
  const re = new RegExp('^\\s*-\\s*`Run`,\\s*\\d{4}-\\d{2}-\\d{2}(?:\\s+\\d{2}:\\d{2})?:\\s*(?:' + i18n.alt('hist.attempt') + ')', 'm');
  return re.test(String(hist || ''));
}
/** Locate the newest Run call id for this card from active adapters' `.ledger/calls.jsonl`, fail-open. */
function findRunCallIdForCard(root, cardId, cardNum) {
  const refs = new Set([cardId, cardNum, cardNum ? 'card-' + cardNum : ''].filter(Boolean));
  try {
    const E = require('../dashboard/lib/engines.cjs');
    for (const a of E.loadAdapters(root)) {
      const ledger = path.join(root, a.dir, '.ledger', 'calls.jsonl');
      if (!fs.existsSync(ledger)) continue;
      const lines = fs.readFileSync(ledger, 'utf8').split(/\r?\n/).reverse();
      for (const ln of lines) {
        if (!ln.trim()) continue;
        let item;
        try { item = JSON.parse(ln); } catch { continue; }
        const cards = Array.isArray(item.cards) ? item.cards.map(String) : [];
        if (!cards.some((c) => refs.has(c))) continue;
        if (item.node && item.node !== 'Run') continue;
        const cid = item.conversationId || item.id;
        if (cid && !String(cid).includes('unknown')) return String(cid);
      }
    }
  } catch { /* ignore */ }
  return null;
}
/** Invoke `card-subagent-spend.cjs` to hydrate Run spend into `target`, fail-open when absent or failing. */
function tryCardSubagentSpend({ root, target, agentId, engineTag, noteText }) {
  try {
    const cleanId = String(agentId || '').trim();
    if (!cleanId) return false;
    const script = resolveScript('card-subagent-spend.cjs');
    if (!script) return false;
    // Validate agentId via require() before running so invalid ids never spawn a child process.
    try {
      const mod = require(script);
      if (mod && mod.AGENT_ID_RE && !mod.AGENT_ID_RE.test(cleanId)) return false;
    } catch { /* fall back to CLI validation */ }
    const args = [script, target, cleanId, '--node', 'Run'];
    if (engineTag) args.push('--engine', engineTag);
    args.push('--write');
    if (noteText) args.push('--desc', String(noteText).trim());
    const r = require('child_process').spawnSync(process.execPath, args, {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, FORMA_SPEND_ROOT: root },
    });
    return r.status === 0;
  } catch {
    return false;
  }
}
/** A Plumb reading in History: `- `Plumb`, YYYY-MM-DD[ HH:MM]: ...` or explicit `Plumb not called` marker.
 *  Precedes the handover to execution on Epic 7 (AGENTS.md §2); no marker - role was not measured. */
function hasPlumbReading(hist) {
  const s = String(hist || '');
  return /^\s*-\s*`Plumb`\s*,\s*\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?:/m.test(s)
    || /\bPlumb not called\b/i.test(s);
}
/** The gate: at the used-up budget the pass is blocked; --override is the caller's decision, handled by the caller. */
function budgetGate({ attempts, budget }) {
  return budget != null && attempts >= budget ? 'block' : 'pass';
}
/** The epic's cards already accepted, waiting for `Core`: `done` with `assignee: "Core"` in done/ — the cycle's
 *  count (§3, counted per epic). One reading for both the acceptance stop and the informational close line. */
function doneCoreCount(doneDir, epic) {
  let count = 0;
  if (!fs.existsSync(doneDir)) return count;
  const target = i18n.epicCodeOf(epic) || epic;
  for (const f of fs.readdirSync(doneDir)) {
    if (!f.endsWith('.md')) continue;
    try {
      const cText = fs.readFileSync(path.join(doneDir, f), 'utf8');
      const cBlock = frontmatterBlock(cText) || '';
      const cEpic = (cBlock.match(/^epic:\s*"(.+?)"/m) || [])[1];
      const cAssignee = (cBlock.match(/^assignee:\s*"?(.+?)"?\s*$/m) || [])[1];
      const cStatus = (cBlock.match(/^status:\s*"(.+?)"/m) || [])[1];
      const cur = i18n.epicCodeOf(cEpic) || cEpic;
      if (cur === target && cStatus === 'done' && cAssignee === 'Core') count++;
    } catch {}
  }
  return count;
}
const NUMERIC_GOAL_RE = /^goal-\d+$/;
function epicBoardNum(epicText) {
  return i18n.epicNumberOf(epicText);
}
/** Open epic 7 cards carrying the same numeric goal-NN label as the closing epic 9/9.x card. */
function openEpic7Blockers(root, goalLabel, excludeCardId) {
  if (!NUMERIC_GOAL_RE.test(String(goalLabel || ''))) return [];
  const blockers = [];
  for (const f of cardFiles(root, /^card-\d+.*\.md$/)) {
    const cid = (path.basename(f).match(/^card-\d+/i) || [])[0];
    if (!cid || (excludeCardId && path.basename(f, '.md') === excludeCardId)) continue;
    let cText;
    try { cText = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const cFm = parseFrontmatter(cText);
    if (epicBoardNum(cFm.epic) !== 7) continue;
    if (String(cFm.status || '').toLowerCase() === 'done') continue;
    if (labelsOf(cText).includes(goalLabel)) blockers.push(cid.toLowerCase());
  }
  return [...new Set(blockers)].sort();
}
/** The acceptance stop at the epic's volume (§3, `k:volume`): at or over the threshold the card waits — the cycle
 *  closes first (`--to core-close`), the next acceptance goes after; below it the move goes on as before.
 *  No declared threshold — no gate: a number is never assumed here. */
function acceptVolumeGate({ count, volume }) {
  return volume != null && count >= volume ? 'block' : 'pass';
}
/** The hash of the readiness criterion (field 3 of the five-fields line); no five fields - null. */
function gateHashOf(taskText) {
  const line = String(taskText).split('\n').map((s) => s.trim()).find((l) => /^\d+\s*[·•]/.test(l));
  if (!line) return null;
  const parts = line.split('|').map((s) => s.trim());
  if (parts.length < 5) return null;
  return { criterion: parts[2], hash: crypto.createHash('sha256').update(parts[2]).digest('hex').slice(0, 16) };
}
/** The recorded gate hash: the last `gate-hash: <hex>` in History, or null. */
function lastGateHash(hist) {
  const matches = [...String(hist).matchAll(/gate-hash:\s*([a-f0-9]{8,64})/gi)];
  return matches.length ? matches[matches.length - 1][1] : null;
}
const KIT_UNIT_SHORT = {
  'kit.role': 'Role', 'kit.skill': 'Skill', 'kit.tool': 'Tool',
  'kit.access': 'Access', 'kit.data': 'Data', 'kit.model': 'Model',
};
/** The kit-completeness gate on `--to run`: the missing units of the prospective kit, short names. */
function kitGateProblems(kitText) {
  return missingUnits(kitText || '').map((k) => KIT_UNIT_SHORT[k] || k);
}
/** The `Model:` unit of a kit (whole block), or '' when absent. */
function modelUnitText(kitText) {
  try { return unitsOf(kitText || '')['kit.model'] || ''; } catch { return ''; }
}
// An explicit override / external or paid model in the Model unit: the words of an override or an
// explicit provider/model address. A plain in-family or tier name ("sonnet, medium") is not explicit.
// Russian stems are -escapes (prohibition 19): \u0432\u043d\u0435\u0448\u043d = external,
// \u043f\u043b\u0430\u0442\u043d = paid, \u043f\u0435\u0440\u0435\u043e\u043f\u0440\u0435\u0434\u0435\u043b = override, \u0437\u0430\u043c\u0435\u043d = replacement.
const BROKER_EXPLICIT_RE = /override|external|paid|bridge|openrouter|\u0432\u043d\u0435\u0448\u043d|\u043f\u043b\u0430\u0442\u043d|\u043f\u0435\u0440\u0435\u043e\u043f\u0440\u0435\u0434\u0435\u043b|\u0437\u0430\u043c\u0435\u043d/i;
// The resource-verification trail inside the Model unit: a subscription or registry mark
// (subscription/OpenCode/ZAI/models.json/broker; the Russian word for subscription in escapes).
const BROKER_TRAIL_RE = /opencode|zai|models\.json|broker|subscription|\u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430/i;
/** The Broker gate on `--to run`: an explicit/external Model needs a `Broker:` line in the kit or a
 *  subscription/registry mark in `Model:`. `{ skip: true }` (--skip-broker-check) always allows. */
function brokerGateCheck(kitText, opts = {}) {
  const kit = String(kitText || '');
  if (opts.skip) return { decision: 'allow', explicit: false, trail: false, exempt: 'skip-broker-check', reason: 'the Broker check is skipped by --skip-broker-check' };
  const model = modelUnitText(kit);
  const explicit = BROKER_EXPLICIT_RE.test(model)
    || /`[^`\n]*[/:][^`\n]*`/.test(model)
    || /\b[A-Za-z][\w.-]*\/[\w.-]+(?:\$[a-z]+)?\b/.test(model);
  if (!explicit) return { decision: 'allow', explicit: false, trail: false, reason: 'no explicit, external or paid model in the Model unit' };
  const brokerLine = /(^|\n)[^\n]*\bbroker\s*:/i.test(kit);
  const trail = brokerLine || BROKER_TRAIL_RE.test(model);
  if (trail) return { decision: 'allow', explicit: true, trail: true, reason: 'the Model override carries a Broker/subscription/registry trail' };
  return {
    decision: 'deny', explicit: true, trail: false,
    reason: 'the handover to Run is stopped - the Model unit names an explicit, external or paid model ("'
      + model.replace(/\s+/g, ' ').slice(0, 160) + '") without a resource-verification trail; expected: a `Broker:` line '
      + 'in ## Kit, or a subscription/registry mark in Model: (subscription/OpenCode/ZAI/models.json/broker), '
      + 'or --skip-broker-check for a backward-compatible test',
  };
}
/** --gate-hash: present - an 8-64 hex value, allowed only in the named scopes; absent - null. */
function gateHashArg(allowed) {
  const v = arg('gate-hash');
  if (process.argv.includes('--gate-hash') && (v == null || v === '')) die(msg('board.card-move.gate_hash_need'));
  if (v != null && !/^[a-f0-9]{8,64}$/i.test(v)) die(msg('board.card-move.gate_hash_bad', { v }));
  if (v != null && !allowed) die(msg('board.card-move.gate_hash_scope'));
  return v == null ? null : v.toLowerCase();
}
/** The pre-write gate: the route and stage of the prospective card, under the same rule date as the board check. */
function preWriteStageProblems(name, text) {
  const { ruleSince } = require('../dashboard/lib/rules.cjs');
  const since = ruleSince(ROOT, 'route-stage');
  if (!since || createdDay(text) < since) return [];
  return routeStageProblems(name, text);
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1);

const id = cardCode(cli.positional()[0]);
const to = arg('to');
let note = arg('note');
const stage = arg('stage');

/** The early spend-parity check (ledger-parity) over the named cards, before any write:
 *  `problems` - a numeric drift of the line from the journal (it stops the handover before the status mutation),
 *  `notes` - "the journal does not cover" (a summary, not a barrier). `extraRows` - the spend lines not yet
 *  on the board (the line this handover itself will append). */
function preWriteParity(ids, extraRows = []) {
  const { run: parityRun } = require('./checks/ledger-parity.cjs');
  const { ruleSince } = require('../dashboard/lib/rules.cjs');
  const info = [];
  const found = parityRun({ root: ROOT, since: ruleSince(ROOT, 'ledger-parity'), info, extraRows });
  const mine = (list) => list.filter((p) => ids.some((cid) => p.includes(cid)));
  return { problems: mine(found), notes: mine(info) };
}

// Closing the cycle (`Core`): --to core-close <NNN…> --note "<the grounds>" - on every named card the line "closed - …" and assignee: null.
// The cards are already in done/ with assignee "Core"; the status and the other fields do not change. Any wrong number - a stop before the first write.
if (to === 'core-close') {
  const words = [];
  for (let i = 0; i < cli.argv.length; i++) {
    if (cli.argv[i] === '--dry') continue;
    if (cli.argv[i].startsWith('--')) { i++; continue; }
    words.push(cli.argv[i]);
  }
  const ids = words.map(cardCode);
  if (!ids.length || ids.some((x) => !x)) die(msg('board.card-move.coreclose_need_ids'));
  if (!note || /[\n]/.test(note)) die(msg('board.card-move.need_note_reason'));
  if (process.argv.includes('--epic')) die('card_stays_in_epic (epic_change_forbidden): --epic is not allowed on --to core-close; a card stays in its original epic');
  if (['kit', 'result', 'session-spend', 'tokens', 'duration-ms', 'agent-id', 'stage', 'gate-hash', 'allow-no-role', 'allow-partial', 'skip-broker-check', 'force-budget', 'override', 'model', 'role'].some((k) => process.argv.includes('--' + k))) die(msg('board.card-move.coreclose_no_other_flags'));
  const day0 = new Date().toISOString().slice(0, 10);
  const resolved = [];
  for (const cid of ids) {
    const found = resolveCardFiles(ROOT, cid);
    if (found.ambiguous) dieAmbiguous(cid, found.ambiguous);
    if (!found.file) die(msg('board.card-move.no_card_nowrite', { cid }));
    const cid0 = path.basename(found.file, '.md');
    if (resolved.some((p) => p.cid === cid0)) die(msg('board.card-move.twice_nowrite', { cid }));
    resolved.push({ cid: cid0, file: found.file });
  }
  const closeLocks = flag('dry') ? [] : [...resolved].sort((a, b) => a.cid.localeCompare(b.cid)).map((r) => acquireCardLockOrExit(r.cid));
  try {
    const plan = [];
    for (const item of resolved) {
      const f0 = item.file;
      const cid0 = item.cid;
      let tx = fs.readFileSync(f0, 'utf8');
      const fm0 = parseFrontmatter(tx);
      if (fm0.status !== 'done' || fm0.assignee !== 'Core') die(msg('board.card-move.need_done_core', { cid0, status: fm0.status, assignee: fm0.assignee }));
      const zh = zoneHeadingIn(tx, 'history');
      if (!zh) die(msg('board.card-move.no_history_zone_nowrite', { cid0 }));
      const hAt = tx.indexOf('\n## ' + zh);
      const zr = zoneHeadingIn(tx, 'result');
      const rAt = zr ? tx.indexOf('\n## ' + zr, hAt + 1) : -1;
      const hEnd = rAt === -1 ? tx.length : rAt;
      const hb = tx.slice(hAt, hEnd).replace(/\s*$/, '');
      tx = tx.slice(0, hAt) + hb + '\n- `Core`, ' + day0 + ': closed — ' + note.replace(/\.?\s*$/, '.') + '\n' + (rAt === -1 ? '' : tx.slice(rAt));
      if (!/^assignee:.*$/m.test(tx)) die(msg('board.card-move.no_assignee_field_nowrite', { cid0 }));
      tx = tx.replace(/^assignee:.*$/m, 'assignee: null');
      const before0 = fs.readFileSync(f0, 'utf8');
      enforceCardStaysInEpic({ cardText: tx, originalText: before0, filePath: f0 });
      plan.push({ cid: cid0, file: f0, text: tx, before: before0 });
    }
    // The early parity check - before the write: a numeric drift stops the closing, "the journal does not cover" - a summary.
    {
      const gate = preWriteParity(plan.map((p) => p.cid));
      if (gate.problems.length) die(msg('board.card-move.close_stopped_parity', { problems: gate.problems.join('\n') }));
      if (gate.notes.length) console.error(gate.notes.map((n) => '· ' + n).join('\n'));
    }
    // The tally over the closing cards (tally.cjs): a printed summary fact, or `tally: unknown` when no
    // attempt records are recorded (or the counter fails) - a warning in the output, never a broken close.
    {
      let tallyLine;
      try {
        const { tally } = require('../dashboard/tally.cjs');
        const t = tally(plan.map((p) => p.file));
        const total = (t && t.total) || {};
        tallyLine = total.attempts
          ? 'tally: attempts=' + total.attempts + ' tokens=' + (total.tokens ? total.tokens : (total.tokensUnknown ? 'unknown' : 0))
            + (total.tokensUnknown && total.tokens ? ' (unknown: ' + total.tokensUnknown + ')' : '')
            + ' seconds=' + (total.seconds ? total.seconds : (total.secondsUnknown ? 'unknown' : 0))
            + ' cards=' + plan.length
          : 'tally: unknown (no attempt records on ' + plan.length + ' card(s))';
      } catch (e) {
        tallyLine = 'tally: unknown (' + e.message + ')';
      }
      console.log(tallyLine);
    }
    if (flag('dry')) { for (const p of plan) console.log(path.relative(ROOT, p.file).replace(/\\/g, '/') + '\n' + p.text); process.exit(0); }
    const restore = () => { for (const p of plan) { try { fs.writeFileSync(p.file, p.before); } catch {} } };
    try {
      for (const p of plan) fs.writeFileSync(p.file, p.text);
      const bad = boardCheck(plan.map((q) => q.cid));
      if (bad.length) {
        restore();
        console.error(msg('board.card-move.close_rolled_back', { problems: bad.join('\n') }));
        process.exit(1);
      }
    } catch (e) {
      restore();
      throw e;
    }
    for (const p of plan) console.log(msg('board.card-move.closed_ok', { cid: p.cid }));
  } finally {
    for (const lp of closeLocks) releaseCardLockSafe(lp);
  }
  autoResources([]);
  touchAutoGraphs();
  syncBrokerBg();
  syncArchivistBg('close', '');
  process.exit(0);
}

// Optional --engine, --model, and --role metadata flags (allowed on --to moves and --stage without --to; rejected on core-close above).
const explicitEngineArg = validateMetaArg('engine', arg('engine'), process.argv.includes('--engine'), ENGINE_TAG_RE);
const modelArg = validateMetaArg('model', arg('model'), process.argv.includes('--model'), MODEL_RE);
const roleArg = validateMetaArg('role', arg('role'), process.argv.includes('--role'), ROLE_RE);
const hasEpicFlag = process.argv.includes('--epic');
const requestedEpic = hasEpicFlag ? arg('epic') : undefined;
const callMeta = metaTag(modelArg, roleArg);
const stageCallMeta = metaTag(modelArg, roleArg, explicitEngineArg);

// The stage key: a closed list of seven (§6); with --to the key must match the target's stage - one call
// writes one stage line; an unknown key or a mismatch - a stop before any write.
if (process.argv.includes('--stage') && (stage == null || stage === '')) die(msg('board.card-move.stage_need_key', { keys: STAGE_KEYS.join('|') }));
if (stage != null && !STAGE_KEYS.includes(stage)) die(msg('board.card-move.bad_stage', { stage, keys: STAGE_KEYS.join('|') }));
if (stage != null && to != null) {
  if (!TARGETS[to]) die(msg('board.card-move.bad_to', { to, targets: Object.keys(TARGETS).join('|') }));
  if (stage !== TARGETS[to].stage) die(msg('board.card-move.stage_to_mismatch', { stage, to, target: TARGETS[to].stage }));
}

// --stage without --to: the stage line only (§6 card-and-board.md), no move - the status, the assignee and
// completedAt do not change; --node names whose line it is (the table §7 does not cover a no-move call);
// the spend and section flags belong to the moves - not accepted; the text after the dash is mandatory.
if (stage != null && !to) {
  const otherFlags = ['kit', 'result', 'session-spend', 'tokens', 'duration-ms', 'agent-id', 'allow-no-role', 'allow-partial', 'skip-broker-check', 'force-budget', 'override'].some((k) => process.argv.includes('--' + k));
  if (otherFlags || (process.argv.includes('--gate-hash') && stage !== 'approve')) die(msg('board.card-move.stage_no_other_flags'));
  const ghArg = gateHashArg(stage === 'approve');
  if (!id) die(msg('board.card-move.need_card_stage'));
  if (!note || /[\n]/.test(note)) die(msg('board.card-move.need_note'));
  const snode = arg('node');
  if (!snode) die(msg('board.card-move.stage_need_node'));
  if (!/^[A-Za-z]\w*$/.test(snode)) die(msg('board.card-move.bad_node', { node: snode }));
  const foundS = resolveCardFiles(ROOT, id);
  if (foundS.ambiguous) dieAmbiguous(id, foundS.ambiguous);
  if (!foundS.file) die(msg('board.card-move.no_card', { id }));
  const fileS = foundS.file;
  if (path.dirname(fileS) !== BOARD) die(msg('board.card-move.in_done', { id }));
  const cardIdS = path.basename(fileS, '.md');
  const stageLock = flag('dry') ? null : acquireCardLockOrExit(cardIdS);
  try {
    if (!fs.existsSync(fileS)) die(msg('board.card-move.no_card', { id }));
    let textS = fs.readFileSync(fileS, 'utf8');
    const originalTextS = textS;
    enforceCardStaysInEpic({ cardText: textS, filePath: fileS, requestedEpic, hasEpicFlag });
    if (stage === 'approve') {
      const gh = gateHashOf(zoneText(textS, 'task'));
      if (!gh) {
        if (ghArg) die(msg('board.card-move.gate_hash_no_five', { id: cardIdS }));
      } else {
        if (ghArg && ghArg !== gh.hash) die(msg('board.card-move.gate_hash_mismatch', { id: cardIdS, got: ghArg, expected: gh.hash }));
        if (!/gate-hash:/i.test(zoneText(textS, 'history')) && !/gate-hash:/i.test(note)) note = `${note} (gate-hash: ${gh.hash})`;
      }
    }
    const nowS = new Date().toISOString();
    textS = setField(textS, 'modified', `"${nowS}"`);
    const stageEng = explicitEngineArg || activeEngineTag();
    if (stageEng) textS = upsertEnginesField(textS, stageEng);
    const zoneHist = zoneHeadingIn(textS, 'history');
    const zoneRes = zoneHeadingIn(textS, 'result');
    if (!zoneHist) die(msg('board.card-move.no_history_zone'));
    const lineS = stageLine(snode, nowS, stage, appendMeta(note, stageCallMeta));
    const histAt = textS.indexOf('\n## ' + zoneHist);
    const resAt = zoneRes ? textS.indexOf('\n## ' + zoneRes, histAt + 1) : -1;
    const histEnd = resAt === -1 ? textS.length : resAt;
    const body = textS.slice(histAt, histEnd).replace(/\s*$/, '');
    textS = textS.slice(0, histAt) + body + '\n' + lineS + '\n' + (resAt === -1 ? '' : textS.slice(resAt));
    const preS = preWriteStageProblems(cardIdS + '.md', textS);
    if (preS.length) die(msg('board.card-move.prewrite_red', { id: cardIdS, problems: preS.join('\n') }));
    enforceCardStaysInEpic({ cardText: textS, originalText: originalTextS });
    if (flag('dry')) { console.log(path.relative(ROOT, fileS).replace(/\\/g, '/') + '\n' + textS); process.exit(0); }
    try {
      fs.writeFileSync(fileS, textS);
      const mine = boardCheck(cardIdS);
      if (mine.length) {
        fs.writeFileSync(fileS, originalTextS);
        refreshDashboardCache();
        console.error(msg('board.card-move.stage_rolled_back', { id: cardIdS, problems: mine.join('\n') }));
        process.exit(1);
      }
    } catch (e) {
      try { fs.writeFileSync(fileS, originalTextS); } catch {}
      refreshDashboardCache();
      throw e;
    }
    console.log(path.relative(ROOT, fileS).replace(/\\/g, '/'));
    refreshDashboardCache();
    console.log(`ok: ${cardIdS} · stage ${stage} (no move)`);
  } finally {
    releaseCardLockSafe(stageLock);
  }
  process.exit(0);
}

if (!id || !to) die(msg('board.card-move.need_card_to', { targets: Object.keys(TARGETS).join('|') }));
if (!TARGETS[to]) die(msg('board.card-move.bad_to', { to, targets: Object.keys(TARGETS).join('|') }));
if (!note || /[\n]/.test(note)) die(msg('board.card-move.need_note'));
const t = TARGETS[to];


/** The engine tag by default: the adapter with the newest transcript; otherwise the only adapter; otherwise empty (--engine is needed). */
function activeEngineTag() {
  const E = require('../dashboard/lib/engines.cjs');
  const newest = (dir, depth) => {
    let t = 0;
    try {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const f = path.join(dir, e.name);
        if (e.isFile()) t = Math.max(t, fs.statSync(f).mtimeMs);
        else if (e.isDirectory() && depth > 0) t = Math.max(t, newest(f, depth - 1));
      }
    } catch {}
    return t;
  };
  let best = null;
  for (const d of E.transcriptDirs(ROOT)) {
    const t = newest(d.dir, 2);
    if (t && (!best || t > best.t)) best = { t, tag: d.tag };
  }
  if (best) return best.tag;
  const tags = E.engineTags(ROOT);
  return tags.length === 1 ? tags[0].tag : '';
}

// The spend: --agent-id is required; --duration-ms is optional (computed from transcript timestamps or cache/ledger fallback);
// --tokens - the manual override when the call's transcript/fallback is absent
const tokens = arg('tokens'), durationMs = arg('duration-ms'), agentId = arg('agent-id');
const cacheRead = arg('cache-read'), turns = arg('turns'), explicitEngine = explicitEngineArg, engine = explicitEngine || activeEngineTag();
const spendGiven = [tokens, durationMs, agentId].some((v) => v != null);
if (spendGiven) {
  if (agentId == null) die(msg('board.card-move.spend_need_duration_agent'));
  const num = {
    ...(tokens != null && { tokens }),
    ...(durationMs != null && { 'duration-ms': durationMs }),
    ...(cacheRead != null && { 'cache-read': cacheRead }),
    ...(turns != null && { turns }),
  };
  for (const [k, v] of Object.entries(num)) if (!/^\d+$/.test(v)) die(msg('board.card-move.need_int', { k, v }));
  if (!/^[\w.:-]+$/.test(agentId)) die(msg('board.card-move.bad_agent_id', { agentId }));
  if (!engine) die(msg('board.card-move.no_engine'));
  if (!/^[a-z][\w-]*$/.test(engine)) die(msg('board.card-move.bad_engine_tag', { engine }));
}
// Without --tokens, N, R and O are read from the call's transcript: the adapter of the engine knows the layout and the step parsing
// (`findTranscript` -> the adapter's `findSubagent`/`stepOf`; without `findSubagent` - the `agent-<id>.jsonl` layout over the sessions);
// read-only. The steps of one record are deduplicated by requestId (otherwise an overstatement).
// No transcript (or missing duration) falls back to .forma/dashboard/.cache/*-usage.json and adapters' .ledger/calls.jsonl;
// still absent - N, R, O or T stay unknown with the reason in the description, not zero.
function readTranscript(agentId, tag, allowAnyEngine = false) {
  let findTranscript;
  try { ({ findTranscript } = require('../dashboard/subagent-transcript.cjs')); } catch { return null; }
  if (!/^[A-Za-z0-9_-]+$/.test(agentId)) return null;
  const found = findTranscript(agentId, ROOT, tag) || (allowAnyEngine ? findTranscript(agentId, ROOT, null) : null);
  if (!found || typeof found.parseUsage !== 'function') return null;
  let lines = [];
  try { lines = fs.readFileSync(found.file, 'utf8').split('\n'); } catch { return null; }
  const seen = new Set(), sum = { in: 0, write: 0, read: 0, out: 0 };
  let steps = 0, hasIn = false, hasOut = false, hasRead = false;
  let stepFirstTs = null, stepLastTs = null, anyFirstTs = null, anyLastTs = null;
  const numOrNull = (x) => (x != null && Number.isFinite(Number(x)) ? Number(x) : null);
  const trackTs = (rawTs, isStep) => {
    if (!rawTs) return;
    const ms = Date.parse(rawTs);
    if (!Number.isFinite(ms)) return;
    if (anyFirstTs == null || ms < anyFirstTs) anyFirstTs = ms;
    if (anyLastTs == null || ms > anyLastTs) anyLastTs = ms;
    if (isStep) {
      if (stepFirstTs == null || ms < stepFirstTs) stepFirstTs = ms;
      if (stepLastTs == null || ms > stepLastTs) stepLastTs = ms;
    }
  };
  for (const ln of lines) {
    if (!ln.trim()) continue;
    let j; try { j = JSON.parse(ln); } catch { continue; }
    trackTs(j.created_at || j.timestamp || j.completedAt || null, false);
    if (!found.stepOf && !ln.includes('cache_read_input_tokens')) continue;
    let u, key, stepTs = null;
    if (typeof found.stepOf === 'function') {
      let st = null;
      try { st = found.stepOf(j); } catch { st = null; }
      if (!st || !st.usage) continue;
      u = st.usage; key = st.requestId;
      stepTs = st.timestamp || j.created_at || j.timestamp || j.completedAt || null;
    } else {
      u = j.message && j.message.usage;
      if (!u || u.cache_read_input_tokens == null) continue;
      key = j.requestId || j.uuid;
      stepTs = j.timestamp || j.created_at || j.completedAt || null;
    }
    if (key != null) { if (seen.has(key)) continue; seen.add(key); }
    const p = found.parseUsage(u);
    const tIn = numOrNull(p.tokens_in);
    const tOut = numOrNull(p.tokens_out);
    const tRead = numOrNull(p.cache_read);
    const tWrite = numOrNull(p.cache_write);
    // Do not require cache_write != null: when tokens_in or tokens_out are finite, treat missing cache_write as 0.
    if (tIn == null && tOut == null) return null;
    if (tIn != null) { sum.in += tIn; hasIn = true; }
    if (tOut != null) { sum.out += tOut; hasOut = true; }
    if (tRead != null) { sum.read += tRead; hasRead = true; }
    sum.write += tWrite != null ? tWrite : 0;
    trackTs(stepTs, true);
    steps++;
  }
  if (!steps || (!hasIn && !hasOut)) return null;
  let durationS = null;
  if (stepFirstTs != null && stepLastTs != null && (steps >= 2 || stepLastTs > stepFirstTs)) {
    durationS = Math.round((stepLastTs - stepFirstTs) / 1000);
  } else if (anyFirstTs != null && anyLastTs != null && anyLastTs > anyFirstTs) {
    durationS = Math.round((anyLastTs - anyFirstTs) / 1000);
  }
  return {
    input: sum.in,
    cacheCreate: sum.write,
    cacheRead: hasRead ? sum.read : null,
    output: hasOut ? sum.out : null,
    total: sum.in + sum.write + (hasRead ? sum.read : 0) + (hasOut ? sum.out : 0),
    durationS,
  };
}
// Fallback hydration from .forma/dashboard/.cache/*-usage.json and active adapters' .ledger/calls.jsonl.
function readFallbackSpend(agentId) {
  const numOrNull = (x) => (x != null && Number.isFinite(Number(x)) ? Number(x) : null);
  const raw = String(agentId || '');
  const bare = raw.replace(/^(?:gemini_|agent_)/, '');
  const matchesId = (item) => {
    if (!item || typeof item !== 'object') return false;
    const cid = item.conversationId != null ? String(item.conversationId) : '';
    const iid = item.id != null ? String(item.id) : '';
    return cid === raw || iid === raw || cid === bare || iid === bare;
  };
  let best = null;
  const mergeRecord = (rec) => {
    const tIn = numOrNull(rec.input ?? rec.input_tokens ?? rec.tokens_in);
    const tOut = numOrNull(rec.output ?? rec.output_tokens ?? rec.tokens_out);
    const tRead = numOrNull(rec.cacheRead ?? rec.cache_read ?? rec.cache_read_tokens);
    const tWrite = numOrNull(rec.cacheWrite ?? rec.cache_write ?? rec.cache_write_tokens);
    const tTot = numOrNull(rec.tokens);
    const dS = numOrNull(rec.duration_s);
    const dMs = numOrNull(rec.duration_ms ?? rec.durationMs);
    const durationS = dS != null ? Math.round(dS) : (dMs != null ? Math.round(dMs / 1000) : null);
    const hasTok = tIn != null || tOut != null || tTot != null;
    if (!hasTok && durationS == null) return;
    if (!best) best = { input: null, cacheCreate: 0, cacheRead: null, output: null, total: null, durationS: null };
    if (hasTok && best.total == null) {
      best.input = tIn != null ? tIn : 0;
      best.output = tOut;
      best.cacheRead = tRead;
      best.cacheCreate = tWrite != null ? tWrite : 0;
      best.total = tTot != null ? tTot : (best.input + (tOut || 0) + (tRead || 0) + best.cacheCreate);
    }
    if (durationS != null && best.durationS == null) best.durationS = durationS;
  };
  const cacheDir = path.join(ROOT, '.forma', 'dashboard', '.cache');
  try {
    if (fs.existsSync(cacheDir)) {
      const files = fs.readdirSync(cacheDir).filter((n) => n.endsWith('-usage.json')).sort();
      for (const name of files) {
        let data;
        try { data = JSON.parse(fs.readFileSync(path.join(cacheDir, name), 'utf8')); } catch { continue; }
        const calls = Array.isArray(data && data.calls) ? data.calls : [];
        for (const c of calls) if (matchesId(c)) mergeRecord(c);
      }
    }
  } catch {}
  try {
    const E = require('../dashboard/lib/engines.cjs');
    for (const a of E.loadAdapters(ROOT)) {
      const ledgerFile = path.join(ROOT, a.dir, '.ledger', 'calls.jsonl');
      if (!fs.existsSync(ledgerFile)) continue;
      let lines = [];
      try { lines = fs.readFileSync(ledgerFile, 'utf8').split(/\r?\n/); } catch { continue; }
      let lastMatch = null;
      for (const ln of lines) {
        if (!ln.trim()) continue;
        let item;
        try { item = JSON.parse(ln); } catch { continue; }
        if (matchesId(item)) lastMatch = item;
      }
      if (lastMatch) mergeRecord(lastMatch);
    }
  } catch {}
  return best;
}
let resolvedTok = null, resolvedDurationS = null, trWhy = '';
if (spendGiven) {
  const needTok = tokens == null;
  const needDur = durationMs == null;
  if (needTok || needDur) {
    const tr = readTranscript(agentId, engine, !explicitEngine);
    if (tr) {
      if (needTok) resolvedTok = tr;
      if (needDur && tr.durationS != null) resolvedDurationS = tr.durationS;
    }
    if ((needTok && !resolvedTok) || (needDur && resolvedDurationS == null)) {
      const fb = readFallbackSpend(agentId);
      if (fb) {
        if (needTok && fb.total != null) resolvedTok = fb;
        if (needDur && resolvedDurationS == null && fb.durationS != null) resolvedDurationS = fb.durationS;
      }
    }
    if (needTok && !resolvedTok) trWhy = msg('board.card-move.tr_why');
  }
}

// The sections: only on "their own" handovers, so the text does not land in the wrong zone
const kitText = arg('kit'), resultText = arg('result');
for (const [k, v] of [['kit', kitText], ['result', resultText]]) {
  if (process.argv.includes('--' + k) && (v == null || v === '')) die(msg('board.card-move.empty_value', { k }));
}
if (kitText != null && to !== 'run') die(msg('board.card-move.kit_only_run'));
if (resultText != null && to !== 'intent') die(msg('board.card-move.result_only_intent'));
if (flag('allow-no-role') && !['run', 'intent', 'accept', 'close'].includes(to)) die('--allow-no-role is accepted only with --to run: it is the named mechanical exception to the Run-role gate (guard-run-role.cjs)');
const allowPartialFlag = process.argv.includes('--allow-partial');
const allowPartialReason = allowPartialFlag ? String(arg('allow-partial') || '').trim() : '';
if (allowPartialFlag && !['accept', 'close'].includes(to)) die('--allow-partial is accepted only with --to accept|close');
if (allowPartialFlag && !allowPartialReason) die('--allow-partial requires a non-empty reason (e.g. --allow-partial "remaining work moved to next cycle")');
if (flag('skip-broker-check') && to !== 'run') die('--skip-broker-check is accepted only with --to run: it skips only the Broker trail check, for backward-compatible tests');
if (flag('force-budget') && to !== 'kit') die('--force-budget is accepted only with --to kit');
if (kitText === '-' && resultText === '-') die(msg('board.card-move.one_stdin'));
const zoneBody = (v, what) => {
  const body = v === '-' ? fs.readFileSync(0, 'utf8') : v;
  if (!String(body).trim()) die(msg('board.card-move.empty_text', { what }));
  if (/^##\s/m.test(body)) die(msg('board.card-move.heading_line', { what }));
  return String(body).replace(/\r\n/g, '\n').replace(/\s+$/, '');
};
const kitBody = kitText != null ? zoneBody(kitText, 'kit') : null;
const resultBody = resultText != null ? zoneBody(resultText, 'result') : null;

// The main session's spend (`Intent`): the lines come from the engine adapter's script, the core knows no paths - it searches the adapters' scripts directory
const sessionSpendArg = arg('session-spend');
if (process.argv.includes('--session-spend') && (sessionSpendArg == null || sessionSpendArg === '')) die(msg('board.card-move.session_need_num'));
if (sessionSpendArg != null) {
  if (to !== 'accept' && to !== 'close') die(msg('board.card-move.session_only_accept_close'));
  if (!/^\d{1,4}$/.test(sessionSpendArg)) die(msg('board.card-move.session_bad_num', { v: sessionSpendArg }));
  if (sessionSpendArg.padStart(3, '0') !== id.replace(/^card-0*(\d+)(?:-.+)?$/, (m, d) => d.padStart(3, '0'))) die(msg('board.card-move.session_wrong_card', { v: sessionSpendArg, id }));
}
function sessionSpendLines(num) {
  const E = require('../dashboard/lib/engines.cjs');
  let script = null;
  for (const a of E.loadAdapters(ROOT)) {
    const f = path.join(ROOT, E.sourcesOf(a).scriptsDir, 'card-session-spend.cjs');
    if (fs.existsSync(f) && (!script || a.spendTag === engine || a.engine === engine)) script = f;
  }
  if (!script) die(msg('board.card-move.no_session_script'));
  const r = require('child_process').spawnSync(process.execPath, [script, num], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) die(msg('board.card-move.session_failed', { num, out: (r.stderr || r.stdout || msg('board.card-move.exit_code', { code: r.status })).trim() }));
  return r.stdout.split(/\r?\n/).filter((l) => l.startsWith('- '));
}

// 1. The card: only a live one - the unified sampling by the exact number, fail-closed under ambiguity
// PROJECT.md is read before any gate: the volume threshold (`k:volume`) is needed by the acceptance stop.
const projectMd = fs.readFileSync(projectFile(ROOT, 'PROJECT.md'), 'utf8');
const found = resolveCardFiles(ROOT, id);
if (found.ambiguous) dieAmbiguous(id, found.ambiguous);
if (!found.file) die(msg('board.card-move.no_card', { id }));
const file = found.file;
if (path.dirname(file) !== BOARD) die(msg('board.card-move.in_done', { id }));
const cardId = path.basename(file, '.md');
const moveLock = flag('dry') ? null : acquireCardLockOrExit(cardId);
let text;
let fm;
let assignee;
try {
  if (!fs.existsSync(file)) die(msg('board.card-move.no_card', { id }));
  text = fs.readFileSync(file, 'utf8');
  const originalText = text;
  fm = parseFrontmatter(text);

  // 1-pre. Immutable epic guard (`card_stays_in_epic`, boards.json contract_version 2.0):
  // block any --epic flag or frontmatter drift that attempts to move an existing card into a different epic.
  enforceCardStaysInEpic({ cardText: text, filePath: file, requestedEpic, hasEpicFlag });

  // 1a. The route gate (AGENTS.md section 2, prohibition 12): no direct return to `run` bypassing `Kit`.
  // Legal from kitting (`Kit`), from `Spec` or `Intent` on Epic 7 with a filled Kit (`kit:plumb/kit?`),
  // from non-Epic-7 owner lanes, and from execution (`in-progress`, the same live call);
  // also blocks stage skips from backlog/todo to accept/close on Epic 7.
  const existingKitNonEmpty = Boolean((zoneText(text, 'kit') || '').trim());
  const hasKit = Boolean((kitText && kitText.trim()) || existingKitNonEmpty);
  const boardContract = loadBoardContract(ROOT);
  const currentBoard = matchBoard(fm.epic, boardContract.boards);
  const routeGate = checkTransition({ to, status: fm.status, assignee: fm.assignee, hasKit, epic: fm.epic });
  if (!routeGate.allowed) die(routeGate.reason);
  const contractGate = checkBoardContractMove({
    board: currentBoard,
    to,
    status: fm.status,
    assignee: fm.assignee,
    history: zoneText(text, 'history'),
    root: ROOT,
    allowNoRole: flag('allow-no-role'),
  });
  if (!contractGate.allowed) die(contractGate.reason);

  // 1a-bis. The epic's cycle volume at the handover to execution (§3, `k:volume`): while the epic already holds
  // the threshold of accepted (done/Core) cards the cycle closes first (`--to core-close`); the card is untouched.
  // A card without an epic has no lane to count: no gate.
  if (to === 'run' && fm.epic) {
    const gate = checkCycleVolume({ root: ROOT, epic: fm.epic, volume: i18n.rowNumber(projectMd, 'volume'),
      count: doneCoreCount(path.join(BOARD, 'done'), fm.epic) });
    if (gate.decision === 'deny') die('the handover to Run is stopped - the epic ' + JSON.stringify(fm.epic) + ' holds '
      + gate.accepted + '/' + gate.volume + ' cards; the cycle closes first (--to core-close)');
  }

  // 1b. The attempt budget (§3, prohibition 3/4): only the executor's passes count; --to kit at the used-up budget
  // is refused before any write. An explicit --force-budget (or --override) unlocks this one pass and writes the bypass line below.
  const override = flag('override') || flag('force-budget');
  let budgetBlocked = false;
  if (to === 'kit') {
    if (requiresFiveFieldApproval({ board: currentBoard, status: fm.status, assignee: fm.assignee, to })) {
      const histBody = zoneText(text, 'history') || '';
      if (!hasFiveFieldApproval(histBody)) {
        const epTag = currentBoard ? ('Epic ' + currentBoard.number + ' (' + currentBoard.approval_mode + ')') : 'card';
        die(epTag + ' -> Kit is stopped - ## History has no five-field approval line (stage approve / human approved)');
      }
    }
    const executor = executorOf(currentBoard);
    const attempts = attemptsIn(zoneText(text, 'history'), executor);
    const budget = budgetOf(zoneText(text, 'task'));
    const exhausted = budgetGate({ attempts, budget }) === 'block';
    if (exhausted && !override) die(msg('board.card-move.budget_exhausted', { id: cardId, budget, attempts, executor }));
    budgetBlocked = exhausted && override;
  }

  // 1c. --gate-hash is scoped: the approval line or the first handover to execution.
  const ghArg = gateHashArg(to === 'run');

  // 1d. The epic's volume at acceptance (§3, `k:volume`): at or over the threshold the card waits before any write —
  // the cycle closes first (`--to core-close`), the next acceptance comes after; below it the move goes as before.
  // A card without an epic has no lane to count: no gate.
  if (to === 'accept' && fm.epic) {
    const volume = i18n.rowNumber(projectMd, 'volume') ?? 25;
    const count = doneCoreCount(path.join(BOARD, 'done'), fm.epic);
    if (acceptVolumeGate({ count, volume }) === 'block') die(msg('board.card-move.accept_volume_stop', { id: cardId, epic: fm.epic, count, vol: volume }));
  }

  // 1d-bis. Numeric goal-NN closing gate on epic 9/9.x cards (v0.0.99): refuse accept/close while open epic 7
  // cards with the same numeric goal-NN remain, unless --allow-partial "<reason>" writes an exception line.
  // Code goals (e.g. goal-channels) are never blocked.
  let goalPartialException = '';
  if ((to === 'accept' || to === 'close') && epicBoardNum(fm.epic) === 9) {
    const goalLabel = labelsOf(text).find((l) => NUMERIC_GOAL_RE.test(l));
    if (goalLabel) {
      const blockers = openEpic7Blockers(ROOT, goalLabel, cardId);
      if (blockers.length > 0) {
        if (!allowPartialReason) {
          die('the handover to ' + to + ' is stopped - numeric goal ' + goalLabel + ' on epic ' + JSON.stringify(fm.epic)
            + ' still has ' + blockers.length + ' open epic 7 card(s): ' + blockers.join(', ')
            + '; expected: close those cards first, or pass --allow-partial "<reason>" to record exception: goal-partial');
        }
        goalPartialException = allowPartialReason;
      }
    }
  }

  // 1e. Non-empty ## Result gate on `--to intent`: keep real existing content, accept explicit --result,
  // or constructively populate `- <note>` when ## Result is empty/placeholder; refuse if both are empty.
  let effectiveResultBody = resultBody;
  if (to === 'intent') {
    const resCheck = resolveResultOnIntent({ existingResult: zoneText(text, 'result'), resultBody, note });
    if (!resCheck.ok) die(resCheck.reason);
    effectiveResultBody = resCheck.resultBody;
  }

  // 2. Who holds `run` (§7): boards.json v2.0 stage_chain / owner
  assignee = t.assignee;
  if (to === 'run') {
    assignee = resolveBoardExecutor(currentBoard);
    const isRunLane = !currentBoard || currentBoard.number === 7;
    const histBody = zoneText(text, 'history');

    // Five-field approval gate by boards.json approval_mode (human_required) or direct spec:intent entry into Epic 7.
    if (requiresFiveFieldApproval({ board: currentBoard, status: fm.status, assignee: fm.assignee, to })
      && !hasFiveFieldApproval(histBody)) {
      const epTag = currentBoard ? ('Epic ' + currentBoard.number + ' (' + currentBoard.approval_mode + ')') : 'card';
      die(epTag + ' -> Run is stopped - ## History has no five-field approval line (stage approve / human approved)');
    }

    // Epic 7 handover to Run follows the Plumb reading (§2): the role was measured (or explicitly
    // marked `Plumb not called`) before Run takes it, unless `--allow-no-role` is passed.
    if (isRunLane && !flag('allow-no-role') && !hasPlumbReading(histBody)) {
      die('Epic 7 -> Run is stopped - the History has no Plumb line or "Plumb not called" marker (the role measurement before execution); '
        + 'measure the role first (plumb-run.cjs --write)');
    }
    // C2 closed loop (Kit -> Plumb -> Run): after `role created:`/`role extended:`, require a subsequent Plumb re-measurement
    // and stop on 2 consecutive below-threshold misses.
    if (!flag('allow-no-role')) {
      const loopGate = checkKitPlumbLoop(histBody);
      if (!loopGate.allowed) die(loopGate.reason);
    }

    // The Run-role gate (AGENTS.md section 2, section 6; guard-run-role.cjs): the prospective
    // `## Kit` - the `--kit` body when this call writes it, else the card's zone - must name a
    // Role whose profile exists on Epic 7, unless `--allow-no-role` was passed explicitly.
    // Non-Epic-7 owner lanes are exempt. A deny stops before any write.
    const roleGate = checkRunRole({
      root: ROOT, cardText: text, epic: fm.epic,
      kitText: kitBody != null ? kitBody : undefined,
      allowNoRole: flag('allow-no-role'),
    });
    if (roleGate.decision === 'deny') die(roleGate.reason);

    // The kit-completeness + Broker gates (kit-completeness-gate.cjs): on Epic 7 the prospective kit -
    // the `--kit` body when this call writes it, else the card's zone - must carry all six units, and
    // an explicit, external or paid Model must carry a resource-verification trail. Non-Epic-7 owner lanes
    // and `--allow-no-role` are exempt from both; `--skip-broker-check` exempts only the Broker check.
    // A deny stops before any write - no incomplete start in Run.
    const prospectiveKit = kitBody != null ? kitBody : zoneText(text, 'kit');
    const kitGateExempt = !isRunLane || flag('allow-no-role');
    if (!kitGateExempt) {
      const missing = kitGateProblems(prospectiveKit);
      if (missing.length) die('the handover to Run is stopped - the prospective ## Kit misses unit(s): '
        + missing.join(', ') + ' (' + missing.length + ' of 6); expected: all six kit units filled '
        + '(Role, Skill, Tool, Access, Data, Model)');
      const missingPaths = verifyKitPaths(prospectiveKit, ROOT);
      if (missingPaths.length) {
        const msgPaths = 'kit Data: references missing path(s): ' + missingPaths.join(', ');
        if (flag('verify-paths')) die('the handover to Run is stopped - ' + msgPaths);
        process.stderr.write('[kit-paths] warning: ' + msgPaths + '\n');
      }
      const broker = brokerGateCheck(prospectiveKit, { skip: flag('skip-broker-check') });
      if (broker.decision === 'deny') die(broker.reason);
    }

    // Gate integrity: the criterion's hash is recorded at the first handover to execution if approval did not.
    const gh = gateHashOf(zoneText(text, 'task'));
    if (!gh) {
      if (ghArg) die(msg('board.card-move.gate_hash_no_five', { id: cardId }));
    } else {
      if (ghArg && ghArg !== gh.hash) die(msg('board.card-move.gate_hash_mismatch', { id: cardId, got: ghArg, expected: gh.hash }));
      if (ghArg && !lastGateHash(zoneText(text, 'history')) && !/gate-hash:/i.test(note)) note = `${note} (gate-hash: ${gh.hash})`;
    }
  }

  // Kit-completeness gate on --to intent|accept|close for Epic 7 (production channels),
  // unless History carries an `exception:` entry or `--allow-no-role` is passed.
  if (['intent', 'accept', 'close'].includes(to)) {
    if (currentBoard && currentBoard.number === 7) {
      const histBody = zoneText(text, 'history') || '';
      const hasException = /\bexception:/i.test(histBody);
      if (!hasException && !flag('allow-no-role')) {
        const missing = kitGateProblems(zoneText(text, 'kit'));
        if (missing.length) {
          die('the handover to ' + to + ' is stopped - ## Kit on Epic 7 misses unit(s): '
            + missing.join(', ') + ' (' + missing.length + ' of 6); expected: all six kit units filled '
            + '(Role, Skill, Tool, Access, Data, Model), or an exception: line in ## History, or --allow-no-role');
        }
      }
    }
  }

  // Gate integrity check on close: criterion must match the recorded hash unless gate-amendment was recorded.
  if (to === 'close') {
    const gh = gateHashOf(zoneText(text, 'task'));
    const histText = zoneText(text, 'history') || '';
    if (gh) {
      const lastHash = lastGateHash(histText);
      if (lastHash && !gh.hash.startsWith(lastHash) && !lastHash.startsWith(gh.hash)) {
        if (!/gate-amendment/i.test(histText)) {
          die(msg('board.card-move.gate_hash_changed', { id: cardId, last: lastHash, current: gh.hash }));
        }
      } else if (!lastHash && !/gate-amendment/i.test(histText)) {
        // A legacy card may close without a hash; record the baseline and say so, never hide the gap.
        console.error(msg('board.card-move.gate_hash_missing', { id: cardId }));
        note = `${note} (gate-hash: ${gh.hash}, recorded at close)`;
      }
    }
  }
  // 3. Whose line: for `intent` - the one who executed, otherwise the node by the table
  const node = arg('node') || (to === 'intent' && ['Run', 'Kit', 'Intent'].includes(fm.assignee) ? fm.assignee : t.by);
  if (!/^[A-Za-z]\w*$/.test(node)) die(msg('board.card-move.bad_node', { node }));

  // 4. The frontmatter edit: status, assignee, modified (+ completedAt on close)
  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  text = setField(text, 'status', `"${t.status}"`);
  text = setField(text, 'assignee', `"${assignee}"`);
  text = setField(text, 'modified', `"${now}"`);
  if (to === 'close') text = setField(text, 'completedAt', `"${now}"`);
  if (engine) text = upsertEnginesField(text, engine);

  // 4b. The body of the "Kit" / "Result" zone - the heading is searched by the anchor or by the dictionary, in any card language
  const setZone = (src, key, body) => {
    const head = i18n.headingRe('zone.' + key, '');
    const lines = src.split('\n');
    const i = lines.findIndex((l) => head.test(l.replace(/\r$/, '')));
    if (i < 0) die(msg('board.card-move.no_zone', { key }));
    let end = lines.findIndex((l, k) => k > i && l.startsWith('## '));
    if (end < 0) end = lines.length;
    return lines.slice(0, i + 1).concat(['', ...body.split('\n'), ''], lines.slice(end)).join('\n');
  };
  if (kitBody != null) text = setZone(text, 'kit', kitBody);
  if (effectiveResultBody != null) text = setZone(text, 'result', effectiveResultBody);

  // 5. The stage line - to the end of the "History" zone (before the result zone)
  const zoneHist = zoneHeadingIn(text, 'history');
  const zoneRes = zoneHeadingIn(text, 'result');
  if (!zoneHist) die(msg('board.card-move.no_history_zone'));
  const noteWithMeta = appendMeta(note, stageCallMeta);
  const spendNoteWithMeta = appendMeta(note, callMeta);
  const line = stageLine(node, now, t.stage, noteWithMeta);
  const histAt = text.indexOf('\n## ' + zoneHist);
  const resAt = zoneRes ? text.indexOf('\n## ' + zoneRes, histAt + 1) : -1;
  const histEnd = resAt === -1 ? text.length : resAt;
  const body = text.slice(histAt, histEnd).replace(/\s*$/, '');
  const n = note.replace(/\.?\s*$/, '.');
  const spendDesc = spendNoteWithMeta.replace(/\.?\s*$/, '.') + (cacheRead != null || (resolvedTok && resolvedTok.cacheRead != null) || trWhy ? '' : msg('board.card-move.cache_read_unknown')) + trWhy;
  const bypass = (budgetBlocked ? `\n- \`${node}\`, ${day}: budget override — ${n}` : '')
    + (goalPartialException ? `\n- \`Intent\`, ${day}: exception: goal-partial — ${goalPartialException.replace(/[\r\n]+/g, ' ')}` : '');
  const spend = !spendGiven ? '' : formatSpendLine({
    node, date: day,
    tokens: tokens != null ? Number(tokens) : (resolvedTok ? resolvedTok.total : null),
    cache_read: cacheRead != null ? Number(cacheRead) : (resolvedTok ? resolvedTok.cacheRead : null),
    tokens_out: tokens != null ? undefined : (resolvedTok ? resolvedTok.output : undefined),
    duration_s: durationMs != null ? Math.round(Number(durationMs) / 1000) : resolvedDurationS,
    turns: turns != null ? Number(turns) : undefined,
    call_id: agentId, engine,
    desc: spendDesc,
  }).replace(/^/, '- ') + '\n';
  const needsAutoHydrate = to === 'intent'
    && Boolean(currentBoard && currentBoard.number === 7)
    && !hasRunSpendLine(zoneText(text, 'history'));
  const subagentScriptAvailable = needsAutoHydrate && !flag('dry') && Boolean(resolveScript('card-subagent-spend.cjs'));
  const deferSpendForSubagent = Boolean(
    subagentScriptAvailable && spendGiven && tokens == null && !resolvedTok && node === 'Run'
  );
  const inlineSpend = deferSpendForSubagent ? '' : spend;
  const sessionLines = sessionSpendArg == null ? '' : sessionSpendLines(sessionSpendArg.padStart(3, '0'))
    .filter((l) => !text.includes(l.split(' — ')[0])).map((l) => l + '\n').join('');
  text = text.slice(0, histAt) + body + '\n' + inlineSpend + sessionLines + line + bypass + '\n' + (resAt === -1 ? '' : text.slice(resAt));

  // 5b. The pre-write gate: the prospective card's route and stage are judged before any mutation.
  enforceCardStaysInEpic({ cardText: text, originalText });
  const pre = preWriteStageProblems(cardId + '.md', text);
  if (pre.length) die(msg('board.card-move.prewrite_red', { id: cardId, problems: pre.join('\n') }));

  // 5c. The early spend-parity check - before the write and before --dry: a numeric drift of the line from the journal
  // stops the handover before the status mutation (the exit not after the write); "the journal does not cover" - a summary, not a barrier.
  {
    const extraRows = [];
    if (inlineSpend) extraRows.push({ file: cardId + '.md', line: inlineSpend });
    for (const l of sessionLines.split('\n').filter(Boolean)) extraRows.push({ file: cardId + '.md', line: l });
    const gate = preWriteParity([cardId], extraRows);
    if (gate.problems.length) die(msg('board.card-move.move_stopped_parity', { problems: gate.problems.join('\n') }));
    if (gate.notes.length) console.error(gate.notes.map((n) => '· ' + n).join('\n'));
  }

  // 6. The write; on close the file goes to done/ (the board extension does it itself, without it - we).
  // The move is committed only if the board check over the written card is green; otherwise the card is restored,
  // so a failed handover never leaves a broken state behind.
  const target = to === 'close' ? path.join(BOARD, 'done', cardId + '.md') : file;
  if (target !== file && fs.existsSync(target)) die(msg('board.card-move.target_exists', { target: path.relative(ROOT, target).replace(/\\/g, '/') }));
  if (flag('dry')) { console.log(path.relative(ROOT, target).replace(/\\/g, '/') + '\n' + text); process.exit(0); }
  const rollback = () => {
    try { if (target !== file && fs.existsSync(target)) fs.rmSync(target, { force: true }); } catch {}
    try { fs.writeFileSync(file, originalText); } catch {}
    refreshDashboardCache();
  };
  if (target !== file) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.renameSync(file, target); }
  try {
    fs.writeFileSync(target, text);
    if (needsAutoHydrate && !hasRunSpendLine(zoneText(text, 'history'))) {
      const cardShortNum = (cardId.match(/^card-0*(\d+)/) || [])[1] || '';
      const hydrateId = agentId || findRunCallIdForCard(ROOT, cardId, cardShortNum);
      if (subagentScriptAvailable && hydrateId) {
        tryCardSubagentSpend({ root: ROOT, target, agentId: hydrateId, engineTag: engine, noteText: note });
        text = fs.readFileSync(target, 'utf8');
      }
      if (deferSpendForSubagent && !hasRunSpendLine(zoneText(text, 'history')) && spend) {
        const zH = zoneHeadingIn(text, 'history');
        const zR = zoneHeadingIn(text, 'result');
        const hIdx = zH ? text.indexOf('\n## ' + zH) : -1;
        const rIdx = zR ? text.indexOf('\n## ' + zR, hIdx + 1) : -1;
        if (hIdx >= 0) {
          const hEnd = rIdx === -1 ? text.length : rIdx;
          const hBody = text.slice(hIdx, hEnd).replace(/\s*$/, '');
          text = text.slice(0, hIdx) + hBody + '\n' + spend + (rIdx === -1 ? '' : text.slice(rIdx));
          fs.writeFileSync(target, text);
        }
      }
      // Isolated CLI Run handoff fallback: when Run itself hands off to Intent without a ledger call_id
      // (e.g. OpenCode/external CLI without .ledger/calls.jsonl), record a truthful unknown-counters attempt line
      // before boardCheck so route-executor does not roll back a genuine Run execution.
      if (node === 'Run' && !hasRunSpendLine(zoneText(text, 'history'))) {
        const fallbackSpend = formatSpendLine({
          node: 'Run',
          date: day,
          tokens: null,
          call_id: agentId || 'unknown',
          engine: engine || 'cli',
          desc: note || 'Run handoff',
        }).replace(/^/, '- ') + '\n';
        const zH = zoneHeadingIn(text, 'history');
        const zR = zoneHeadingIn(text, 'result');
        const hIdx = zH ? text.indexOf('\n## ' + zH) : -1;
        const rIdx = zR ? text.indexOf('\n## ' + zR, hIdx + 1) : -1;
        if (hIdx >= 0) {
          const hEnd = rIdx === -1 ? text.length : rIdx;
          const hBody = text.slice(hIdx, hEnd).replace(/\s*$/, '');
          text = text.slice(0, hIdx) + hBody + '\n' + fallbackSpend + (rIdx === -1 ? '' : text.slice(rIdx));
          fs.writeFileSync(target, text);
        }
      }
    }
    // 7. The check over this card - before the move is reported as done
    const mine = boardCheck(cardId);
    if (mine.length) {
      rollback();
      console.error(msg('board.card-move.move_rolled_back', { id: cardId, problems: mine.join('\n') }));
      process.exit(1);
    }
  } catch (e) {
    rollback();
    throw e;
  }
  console.log(path.relative(ROOT, target).replace(/\\/g, '/'));

  // On --to run, write the clean history-stripped card (prohibition 7) to .forma/living/task-clean/<card-NNN>.md
  // and also to project/cards/<card-NNN>/task-clean.md (plus work/task-clean.md) when project/ exists.
  if (to === 'run') {
    try {
      const cleanText = cleanCardForRun(text);
      const cardShort = (cardId.match(/^(card-\d+)/) || [])[1] || cardId;
      const livingCleanDir = path.join(ROOT, '.forma', 'living', 'task-clean');
      fs.mkdirSync(livingCleanDir, { recursive: true });
      fs.writeFileSync(path.join(livingCleanDir, cardShort + '.md'), cleanText, 'utf8');
      const projectDir = path.join(ROOT, 'project');
      const cardsDir = path.join(projectDir, 'cards');
      if (fs.existsSync(projectDir) || fs.existsSync(cardsDir)) {
        const cardMatDir = path.join(cardsDir, cardShort);
        fs.mkdirSync(cardMatDir, { recursive: true });
        fs.writeFileSync(path.join(cardMatDir, 'task-clean.md'), cleanText, 'utf8');
        const workDir = path.join(cardMatDir, 'work');
        fs.mkdirSync(workDir, { recursive: true });
        fs.writeFileSync(path.join(workDir, 'task-clean.md'), cleanText, 'utf8');
      }
    } catch {}
  }

  // 6b. The dashboard cache invalidation / recalculation at a card update
  refreshDashboardCache();
} finally {
  releaseCardLockSafe(moveLock);
}
console.log(`ok: ${cardId} → ${t.status}/${assignee} · stage ${t.stage}`);
// Fail-safe event emit to .forma/living/board-queue.jsonl
try {
  const bq = require('../scripts/board-queue.cjs');
  const cardShort = (cardId.match(/^(card-\d+)/) || [])[1] || cardId;
  const goalLabel = labelsOf(text).find(l => /^goal-/.test(l)) || null;
  bq.appendEvent(ROOT, {
    event: 'card.moved',
    card: cardShort,
    to,
    assignee,
    status: t.status,
    epic: fm.epic || null,
    goal: goalLabel,
    engine: engine || null,
  });
} catch {}
try {
  const formaTrace = require('../scripts/forma-trace.cjs');
  if (formaTrace.isTraceActive(ROOT, { card: target })) {
    formaTrace.recordBoardTransition({
      root: ROOT,
      card: target,
      fromStatus: fm.status || null,
      fromAssignee: fm.assignee || null,
      to,
      stage: t.stage,
      node,
      note,
    });
  }
} catch {}
const cardNumArg = (cardId.match(/^card-(\d+)/) || [])[1] || cardId;
if (to === 'intent') autoResources(['--no-vision']);
else if (to === 'accept' || to === 'close') autoResources(['--card', cardNumArg]);
touchAutoGraphs();
if (to === 'accept' || to === 'close') {
  syncBrokerBg();
  syncArchivistBg(to === 'close' ? 'close' : 'accept', cardNumArg);
}

if (to === 'close') {
  runHygieneBg();
  const epic = fm.epic;
  if (epic) {
    // The informational line only (§3): the count is a reminder of the cycle, not a barrier — the barrier stands at `--to accept`.
    const cycleVol = i18n.rowNumber(projectMd, 'volume') ?? 25;
    const count = doneCoreCount(path.join(BOARD, 'done'), epic);
    const note = count >= cycleVol ? msg('board.card-move.cycle_time') : msg('board.card-move.cycle_accumulating');
    console.log(msg('board.card-move.cycle_line', { epic, count, vol: cycleVol, note }));
    if (count >= Math.max(1, cycleVol - 1)) {
      try {
        const precollect = path.join(ROOT, '.forma', 'board', 'core-precollect.cjs');
        if (fs.existsSync(precollect)) {
          require('child_process').spawn(process.execPath, [precollect, '--root', ROOT, '--epic', epic],
            { cwd: ROOT, detached: true, stdio: 'ignore', windowsHide: true }).unref();
        }
      } catch {}
    }
  }
  // The local backlog scan of the closed card (backlog.cjs's shared matcher): the Result's follow-up
  // observations are printed with the open-a-card hint - a reminder only; the move never aborts here,
  // even on an older install without the scanner.
  let followups = [];
  try { followups = zoneText(text, 'result').split('\n').map((l) => require('./backlog.cjs').followupTail(l)).filter(Boolean); } catch {}
  if (followups.length) {
    for (const l of followups) console.log(l);
    console.log(i18n.message('board.backlog.close_hint', {}, i18n.projectLang(ROOT)));
  }
}

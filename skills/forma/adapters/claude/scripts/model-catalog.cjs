#!/usr/bin/env node
'use strict';

/**
 * model-catalog.cjs - the role->model->tier catalog of one engine and the model registry's duty check.
 *
 * --catalog [--engine <id>] [--registry <file>]
 *   One line per run profile of the engine: `role | model | tier`, read from the profile file's
 *   frontmatter. `--engine <id>` resolves the engine adapter's runRolesDir through
 *   .forma/dashboard/lib/engines.cjs (the same lookup plumb-run.cjs uses); without it the canon dir
 *   `.claude/agents/run`. A role whose canon file carries a different model gets a following reference
 *   line `canon: role | model | tier` - an address of another engine is a reference, not a candidate.
 *   The zone generator may override a mirror's frontmatter models: the mirror header is not the canon.
 *   With `--engine <id>` the printed roles are also checked against the registry (the same living form
 *   --check reads): a role whose model is named by no row of that engine and a row of that engine
 *   named by no role are findings (exit 1), and the summary carries the counters
 *   `summary: profiles N, outside the registry M, rows unused K`. A role's model matches a row by the
 *   full address or by the row's model part, case-insensitive. The registry is absent or unreadable -
 *   a refusal, exit 2, never a silent pass. Exit 0 - no findings.
 *
 * --check [--registry <file>] [--source <dir>] [--view <file>]
 *   The diff of the model registry against the adapters' saved outputs and against the human view.
 *   The view is the living project/config/MODELS.md, and it stays the default only while the living
 *   registry is in use: `--registry` marks a fixture run, which reads no living view and compares one
 *   only when `--view <file>` names it. `--view <file>` always compares the pair it names.
 *   Registry: the living form of project/config/models.json - a `models` array (a row: `key`,
 *   `address` or `id`, `engine`, the price class in `price_class`, optional `rates` {input, cache,
 *   output}, optional `status`, `candidate`, `reference`, `pending`), the `bindings` array
 *   ({role, engine, candidates}) or the older map form, and an optional `exclusions` array.
 *   Adapters, id -> default saved-output path:
 *     zcode-listmodels  project/config/model-snapshot.txt  (ListModels snapshot form)
 *     zcode-gocost      .zcode/.state/go-cost-models.json  (go-cost --models JSON: {models: {id: rates}})
 *     antigravity-agy   project/config/model-snapshot-agy.txt  (lines form: `agy models` saved output)
 *     qwen-settings     project/config/model-snapshot-qwen.txt  (settings form: the engine's own list)
 *     claude-zone       project/config/model-snapshot-claude.txt  (lines form: declared zone models - the engine has no list command)
 *     qoder-zone        project/config/model-snapshot-qoder.txt  (lines form: declared zone models of a dormant engine)
 *   `--source <dir>` replaces every default with `<dir>/<adapter-id>.txt|.json` (the file must exist
 *   there to be read). Parsers: the ListModels form is read by dispatch-address.cjs's readSnapshot;
 *   go-cost keys are bare model ids with rates; the lines form reads the model name as the whole line
 *   up to a separator (tab, ` | `, ` #`, ` -- `, an em dash) and, when the name is a `provider/model`
 *   address, splits it - so a model name with spaces is read whole. Matching is case-insensitive, by
 *   provider+model for the snapshot form and by bare model id for the other two. An entry marked
 *   `[disabled]` does not satisfy its row.
 *   Findings (each names the address and the expected value; exit 1):
 *     appeared - a tracked model at a new address or plan (see the keeping rule below);
 *     missing  - a registry row absent from every readable source of its engine (an engine with no
 *                readable source reports "no data" and its rows are never called missing; a row whose
 *                status is `absent` is known gone, not missing);
 *     price    - a row's rates differ from the go-cost source's rates for the same model id;
 *     binding  - a binding names an address absent from the registry rows, or an address outside
 *                every readable source of its engine;
 *     pending  - a row carries `pending` (written by --refresh): the human has not confirmed the
 *                round's diff yet, so the check stays red until that confirmation removes the mark;
 *     view     - the human view (MODELS.md) disagrees with the registry: a row's key, address,
 *                engine, tier, price class, status or candidacy, or an engine row's status, adapter,
 *                plan, default model or date, or the set of rows itself.
 *   The keeping rule: `appeared` is limited to the registry's keeping - an adapter entry is called
 *   appeared only when its provider is declared by rows of the same engine AND its model is already
 *   kept by the registry, while no row names the entry's address (a tracked model at a new address
 *   or plan). A model outside the keeping never becomes a finding: the registry deliberately keeps
 *   the chosen rows, and a new model enters by the round's decision, not by this check.
 *   A missing source prints `<engine>/<adapter>: no data (<path>)` - a closed refusal, never a guess.
 *   Exit: 0 - no findings; 1 - findings or a usage problem (stderr names it); 2 - refusal (the registry
 *   is absent or unreadable - fail-closed, nothing on stdout).
 *
 * --refresh [--registry <file>] [--source <dir>] [--date YYYY-MM-DD]
 *   The round's diff, written into the registry itself (never into the view): a tracked model at a
 *   new address or plan -> a new row, `status: unconfirmed`, `candidate: false`, `pending: <date>`;
 *   a row absent from every readable source of its engine, or marked `[disabled]` there -> `status:
 *   absent`, `pending: <date>`; a binding address outside the snapshot -> a `binding` finding, not a
 *   write. An engine without a readable source changes nothing (no data, never a guess). The file is
 *   rewritten only when there is a change; the view is left to --sync-view. Prints one `refresh:` line
 *   per change and a summary; exit 0 - written (or nothing to write), 1 - a binding finding, 2 -
 *   refusal (the registry is absent or unreadable).
 *
 * --sync-view [--registry <file>] [--view <file>]
 *   Builds the human view (project/config/MODELS.md) from the registry: the tables of engines, models,
 *   bindings and exclusions and the gaps section are rebuilt from JSON, other sections and the
 *   preamble are kept as they are. Exit 0 - written; 2 - refusal (the registry is absent or unreadable).
 *   The pair is then checked by --check's `view` finding; the JSON is the source, the view follows it.
 *
 * --self-test
 *   Fixture run in the project's resolved temp base (FORMA_TEST_TMP, else os.tmpdir): a consistent
 *   registry (exit 0, no findings), a divergent one (exit 1, the missing and price labels with the
 *   addresses), a source-less engine (the no-data line, no missing findings), an absent registry
 *   (exit 2), a binding naming an unknown address, the keeping rule (a tracked model at a new address
 *   is appeared, an untracked model of the same provider is not), --refresh on a fixture (unconfirmed
 *   and absent written, --check red by pending until the mark is removed), the view pair (a divergent
 *   cell caught, --sync-view restoring it), the fixture run's hermeticity (a temp root with a planted
 *   project/config/MODELS.md and a fixture registry give no view findings, the same view named by
 *   --view is still caught, and without --registry the planted living pair stays compared), and the
 *   catalog. The repository is not touched.
 *
 * The printed labels are data literals of the project language, written as \u escapes
 * (prohibition 19). Part of the core: carries no project traces (prohibition 16); the default paths
 * are protocol conventions named by the model-registry decision, not facts of one product.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const LABEL_APPEARED = '\u043f\u043e\u044f\u0432\u0438\u043b\u043e\u0441\u044c'; // appeared
const LABEL_MISSING = '\u0438\u0441\u0447\u0435\u0437\u043b\u043e'; // missing
const LABEL_PRICE = '\u043f\u0440\u0430\u0439\u0441'; // price
const LABEL_NO_DATA = '\u043d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445'; // no data
const LABEL_BINDING = '\u043f\u0435\u0440\u0435\u0447\u0435\u043d\u044c'; // candidate list
const LABEL_PENDING = '\u043d\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u043e'; // not confirmed
const LABEL_VIEW = '\u0432\u0438\u0434'; // view

// The human view's static texts: data literals of the project language (\u escapes, prohibition 19).
const VIEW_TEXT = {
  title: '# \u0420\u0435\u0435\u0441\u0442\u0440 \u043c\u043e\u0434\u0435\u043b\u0435\u0439 \u2014 \u0447\u0435\u043b\u043e\u0432\u0435\u0447\u0435\u0441\u043a\u0438\u0439 \u0432\u0438\u0434',
  source: '> \u0421\u043e\u0431\u0440\u0430\u043d \u0438\u0437 `project/config/models.json`; \u043f\u0440\u0430\u0432\u043a\u0438 \u2014 \u0432 JSON, \u043d\u0435 \u0437\u0434\u0435\u0441\u044c.',
  version: '> \u0412\u0435\u0440\u0441\u0438\u044f \u0440\u0435\u0435\u0441\u0442\u0440\u0430: ',
  round: ' \u00b7 \u043a\u0440\u0443\u0433: ',
  updated: ' \u00b7 \u043e\u0431\u043d\u043e\u0432\u043b\u0451\u043d: ',
  engines: '## \u0414\u0432\u0438\u0436\u043a\u0438',
  engineLegend: '\u041e\u0431\u043e\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f: `active` \u2014 \u0430\u043a\u0442\u0438\u0432\u0435\u043d, `asleep` \u2014 \u0441\u043f\u0438\u0442, `unavailable` \u2014 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d.',
  models: '## \u041c\u043e\u0434\u0435\u043b\u0438',
  statusLegend: '\u041e\u0431\u043e\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u0441\u0442\u0430\u0442\u0443\u0441\u0430: `available` \u2014 \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u0430 \u043f\u043e \u0441\u043d\u0438\u043c\u043a\u0443 \u0438\u043b\u0438 \u0432\u044b\u0432\u043e\u0434\u0443 \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u0430, `absent` \u2014 \u0438\u0441\u0447\u0435\u0437\u043b\u0430 \u0438\u043b\u0438 `disabled`, `unconfirmed` \u2014 \u043d\u0435 \u043f\u043e\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043d\u0430.',
  priceLegend: '\u041e\u0431\u043e\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u043a\u043b\u0430\u0441\u0441\u0430 \u0446\u0435\u043d\u044b: `subscription` \u2014 \u0444\u0438\u043a\u0441\u0438\u0440\u043e\u0432\u0430\u043d\u043d\u0430\u044f \u043f\u043e\u0434\u043f\u0438\u0441\u043a\u0430, `metered` \u2014 \u0437\u0430 \u0442\u043e\u043a\u0435\u043d, `external` \u2014 \u0437\u0430 \u0432\u044b\u0437\u043e\u0432, `unknown` \u2014 \u0446\u0435\u043d\u044b \u0432 \u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a\u0435 \u043d\u0435\u0442.',
  bindings: '## \u041f\u0440\u0438\u0432\u044f\u0437\u043a\u0430 \u00ab\u0440\u043e\u043b\u044c \u00d7 \u0434\u0432\u0438\u0436\u043e\u043a \u2192 \u043a\u0430\u043d\u0434\u0438\u0434\u0430\u0442\u044b (1\u20134)\u00bb',
  bindingNote: '\u0421\u0442\u0440\u043e\u043a\u0430-\u0441\u043f\u0440\u0430\u0432\u043a\u0430 \u0432 \u0442\u0430\u0431\u043b\u0438\u0446\u0435 \u2014 \u043d\u0435 \u043a\u0430\u043d\u0434\u0438\u0434\u0430\u0442: \u043c\u043e\u0434\u0435\u043b\u044c \u0434\u0440\u0443\u0433\u043e\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430.',
  exclusions: '## \u0418\u0441\u043a\u043b\u044e\u0447\u0435\u043d\u0438\u044f \u0440\u0435\u0435\u0441\u0442\u0440\u0430',
  exclusionsNote: '\u041c\u043e\u0434\u0435\u043b\u0438, \u043a\u043e\u0442\u043e\u0440\u044b\u0435 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b \u043c\u043e\u0436\u0435\u0442 \u043f\u043e\u0437\u0432\u0430\u0442\u044c \u0432\u043d\u0435 \u0441\u0442\u0440\u043e\u043a \u0440\u0435\u0435\u0441\u0442\u0440\u0430: \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 \u043f\u0440\u0438\u043d\u0430\u0434\u043b\u0435\u0436\u0438\u0442 \u0437\u0435\u0440\u043a\u0430\u043b\u0443 \u0441\u0432\u043e\u0435\u0433\u043e \u0434\u0432\u0438\u0436\u043a\u0430, \u0430 \u043d\u0435 \u0432\u044b\u0431\u043e\u0440\u0443 \u0441\u0435\u0441\u0441\u0438\u0438. \u0421\u0442\u0440\u043e\u043a\u0430 \u0440\u0435\u0435\u0441\u0442\u0440\u0430 \u043d\u0435 \u0437\u0430\u0432\u043e\u0434\u0438\u0442\u0441\u044f, \u043f\u043e\u043a\u0430 \u0447\u0435\u043b\u043e\u0432\u0435\u043a \u043d\u0435 \u0440\u0435\u0448\u0438\u0442 \u043d\u0430 \u043a\u0440\u0443\u0433\u0435.',
  gaps: '## \u041f\u0440\u043e\u0431\u0435\u043b\u044b',
  roleBindings: '## \u0421\u043b\u043e\u0439 2: \u043f\u0440\u0438\u0432\u044f\u0437\u043a\u0438 \u0443\u0437\u043b\u043e\u0432 (Spec / Kit / Core / Run)',
  taskProfiles: '## \u0421\u043b\u043e\u0439 2: \u043f\u0440\u043e\u0444\u0438\u043b\u0438 \u0437\u0430\u0434\u0430\u0447 Run',
  layer3: '## \u0421\u043b\u043e\u0439 3: \u043f\u0435\u0440\u0435\u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u0432 ## Kit (Model)',
  yes: '\u0434\u0430',
  no: '\u043d\u0435\u0442',
  noRef: '\u043d\u0435\u0442 (\u0441\u043f\u0440\u0430\u0432\u043a\u0430)',
  newLimits: '\u043e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u043e \u0430\u0434\u0430\u043f\u0442\u0435\u0440\u043e\u043c ',
  newLimitsTail: '; \u043c\u043e\u0434\u0435\u043b\u044c \u043d\u0435 \u043e\u0446\u0435\u043d\u0435\u043d\u0430 \u2014 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435 \u0447\u0435\u043b\u043e\u0432\u0435\u043a\u0430 \u043d\u0430 \u043a\u0440\u0443\u0433\u0435',
  newSource: '\u0430\u0434\u0440\u0435\u0441 \u043e\u0442\u0441\u043b\u0435\u0436\u0438\u0432\u0430\u0435\u043c\u043e\u0439 \u043c\u043e\u0434\u0435\u043b\u0438 \u043f\u043e\u0434 \u043d\u043e\u0432\u044b\u043c \u043f\u0440\u043e\u0432\u0430\u0439\u0434\u0435\u0440\u043e\u043c \u0438\u043b\u0438 \u043f\u043b\u0430\u043d\u043e\u043c (--refresh)',
};

const VIEW_HEADERS = {
  engines: ['\u0414\u0432\u0438\u0436\u043e\u043a', '\u0421\u0442\u0430\u0442\u0443\u0441', '\u0410\u0434\u0430\u043f\u0442\u0435\u0440', '\u041f\u043b\u0430\u043d', '\u041c\u043e\u0434\u0435\u043b\u044c \u043f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e', '\u041f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e', '\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a'],
  models: ['\u041a\u043b\u044e\u0447', '\u0410\u0434\u0440\u0435\u0441', '\u0414\u0432\u0438\u0436\u043e\u043a', '\u041f\u043b\u0430\u043d', '\u0412\u0438\u0434', '\u0423\u0440\u043e\u0432\u0435\u043d\u044c', '\u0421\u0438\u043b\u0430', '\u041a\u043b\u0430\u0441\u0441 \u0446\u0435\u043d\u044b', '\u0423\u0440\u043e\u0432\u043d\u0438', '\u041e\u0433\u0440\u0430\u043d\u0438\u0447\u0435\u043d\u0438\u044f', '\u0421\u0442\u0430\u0442\u0443\u0441', '\u0414\u0430\u0442\u0430', '\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a', '\u041a\u0430\u043d\u0434\u0438\u0434\u0430\u0442'],
  bindings: ['\u0420\u043e\u043b\u044c', '\u0414\u0432\u0438\u0436\u043e\u043a', '\u041a\u0430\u043d\u0434\u0438\u0434\u0430\u0442\u044b', '\u041e\u0441\u043d\u043e\u0432\u0430\u043d\u0438\u0435', '\u041f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043e'],
  exclusions: ['\u041c\u043e\u0434\u0435\u043b\u044c', '\u0417\u043e\u043d\u0430', '\u0424\u0430\u0439\u043b\u044b-\u0438\u0441\u0442\u043e\u0447\u043d\u0438\u043a\u0438', '\u041f\u0440\u0438\u0447\u0438\u043d\u0430'],
  gaps: ['\u041f\u043e\u043b\u0435', '\u0413\u0434\u0435', '\u0427\u0442\u043e \u0438\u0441\u043a\u0430\u043b\u0438', '\u0417\u043d\u0430\u0447\u0435\u043d\u0438\u0435'],
  roleBindings: ['\u0414\u0432\u0438\u0436\u043e\u043a', '\u0423\u0437\u0435\u043b', '\u041f\u043e \u0443\u043c\u043e\u043b\u0447\u0430\u043d\u0438\u044e', '\u0423\u0441\u0438\u043b\u0438\u0435', '\u0423\u0440\u043e\u0432\u0435\u043d\u044c', '\u0413\u043e\u0442\u043e\u0432\u044b\u0435 \u0432\u0430\u0440\u0438\u0430\u043d\u0442\u044b Kit'],
  taskProfiles: ['\u041f\u0440\u043e\u0444\u0438\u043b\u044c', '\u0412\u0438\u0434', '\u0423\u0440\u043e\u0432\u0435\u043d\u044c', '\u0423\u0441\u0438\u043b\u0438\u0435', '\u041a\u0430\u043d\u0434\u0438\u0434\u0430\u0442\u044b', '\u041d\u0430\u0437\u043d\u0430\u0447\u0435\u043d\u0438\u0435'],
};

const ADDRESS_RE = /([A-Za-z0-9][A-Za-z0-9._:-]*)\/([A-Za-z0-9][A-Za-z0-9._-]*)/g;
// A model name in the lines form ends at the first separator: a tab, a pipe cell, a comment, a dash.
const LINE_SEPARATOR = /\t| \| | #| -- | \u2014/;

// Adapter -> engine, saved-output extension, parser, default path (protocol convention) or null.
const ADAPTERS = [
  { id: 'zcode-listmodels', engine: 'zcode', ext: '.txt', parser: 'snapshot', def: ['project', 'config', 'model-snapshot.txt'] },
  { id: 'zcode-gocost', engine: 'zcode', ext: '.json', parser: 'gocost', def: ['.zcode', '.state', 'go-cost-models.json'] },
  { id: 'antigravity-agy', engine: 'antigravity', ext: '.txt', parser: 'lines', def: ['project', 'config', 'model-snapshot-agy.txt'] },
  { id: 'qwen-settings', engine: 'qwen', ext: '.txt', parser: 'lines', def: ['project', 'config', 'model-snapshot-qwen.txt'] },
  { id: 'claude-zone', engine: 'claude', ext: '.txt', parser: 'lines', def: ['project', 'config', 'model-snapshot-claude.txt'] },
  { id: 'qoder-zone', engine: 'qoder', ext: '.txt', parser: 'lines', def: ['project', 'config', 'model-snapshot-qoder.txt'] },
];

function lower(s) { return String(s || '').toLowerCase(); }

/** provider/model of a full address; a bare id keeps provider null. */
function splitAddress(address) {
  const i = String(address || '').lastIndexOf('/');
  if (i < 0) return { provider: null, model: String(address || '') };
  return { provider: address.slice(0, i), model: address.slice(i + 1) };
}

/** The path as the project writes it: relative to the root when inside it, absolute otherwise. */
function display(file, root) {
  if (!file) return '(no default path agreed)';
  const rel = path.relative(root, file);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel.split(path.sep).join('/');
  return file;
}

function firstAddressOf(text) {
  ADDRESS_RE.lastIndex = 0;
  const m = ADDRESS_RE.exec(String(text || ''));
  return m ? { provider: m[1], model: m[2] } : null;
}

/** The adapter's entries: {key, address, provider, model, disabled, rates}. File absent -> ok false. */
function readSource(adapter, sourceDir, root) {
  const file = sourceDir
    ? path.join(sourceDir, adapter.id + adapter.ext)
    : (adapter.def ? path.join(root, ...adapter.def) : null);
  const shown = display(file, root);
  if (!file || !fs.existsSync(file)) return { ok: false, file, shown };
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { ok: false, file, shown }; }
  if (adapter.parser === 'snapshot') {
    const { readSnapshot } = require('./dispatch-address.cjs');
    const rows = readSnapshot(file);
    if (!rows) return { ok: false, file, shown };
    const disabled = new Set();
    for (const raw of text.split(/\r?\n/)) {
      if (!/\[disabled\]/i.test(raw)) continue;
      const a = firstAddressOf(raw);
      if (a) disabled.add(lower(a.provider) + '/' + lower(a.model));
    }
    const entries = rows.map((r) => {
      const key = lower(r.provider) + '/' + lower(r.model);
      return { key, address: r.provider + '/' + r.model, provider: lower(r.provider), model: lower(r.model), disabled: disabled.has(key), rates: null };
    });
    return { ok: true, file, shown, entries };
  }
  if (adapter.parser === 'gocost') {
    let data;
    try { data = JSON.parse(text); } catch { return { ok: false, file, shown }; }
    const models = data && typeof data === 'object' && data.models && typeof data.models === 'object' ? data.models : null;
    if (!models) return { ok: false, file, shown };
    const entries = [];
    for (const [id, rates] of Object.entries(models)) {
      entries.push({ key: lower(id), address: id, provider: null, model: lower(id), disabled: false, rates: rates && typeof rates === 'object' ? rates : null });
    }
    return { ok: true, file, shown, entries };
  }
  // lines: the model name is the whole line up to a separator; an address-shaped name is split
  const entries = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const name = line.split(LINE_SEPARATOR)[0].trim();
    if (!name) continue;
    const m = /^([A-Za-z0-9][A-Za-z0-9._:-]*)\/([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(name);
    const provider = m ? lower(m[1]) : null;
    const model = lower(m ? m[2] : name);
    const address = m ? m[1] + '/' + m[2] : name;
    entries.push({ key: lower(address), address, provider, model, disabled: /\[disabled\]/i.test(line), rates: null });
  }
  return { ok: true, file, shown, entries };
}

function entryMatchesRow(parser, row, entry) {
  return parser === 'snapshot'
    ? (row.provider && entry.provider === lower(row.provider) && entry.model === lower(row.model))
    : entry.model === lower(row.model);
}

function addressesIn(value, into) {
  if (Array.isArray(value)) { for (const v of value) addressesIn(v, into); return; }
  const s = String(value || '');
  ADDRESS_RE.lastIndex = 0;
  let m;
  while ((m = ADDRESS_RE.exec(s)) !== null) into.push(m[0]);
}

/** The registry JSON text parsed, or {error}; null when the file is absent/unreadable. */
function readRegistryRaw(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  try { return { text, data: JSON.parse(text) }; } catch { return { error: 'the registry is not valid JSON' }; }
}

/** Rows, notes, bindings, exclusions and the raw data - the living form of the registry. */
function toRegistry(data) {
  const rawRows = Array.isArray(data) ? data : (data && Array.isArray(data.models) ? data.models : null);
  if (!rawRows) return { error: 'the registry carries no models array' };
  const rows = [];
  const notes = [];
  for (const [i, raw] of rawRows.entries()) {
    const address = raw && typeof raw === 'object' ? String(raw.address || raw.id || '').trim() : '';
    const engine = raw && typeof raw === 'object' ? String(raw.engine || '').trim().toLowerCase() : '';
    if (!address || !engine) { notes.push({ index: i, address, engine }); continue; }
    const priceClass = typeof (raw && raw.price_class) === 'string' ? raw.price_class
      : (typeof (raw && raw.price) === 'string' ? raw.price : '');
    rows.push({
      address,
      engine,
      ...splitAddress(address),
      key: typeof (raw && raw.key) === 'string' ? raw.key : address,
      priceClass,
      rates: raw && raw.rates && typeof raw.rates === 'object' ? raw.rates : null,
      status: typeof (raw && raw.status) === 'string' ? raw.status : '',
      candidate: raw && raw.candidate === true,
      reference: raw && raw.reference === true,
      pending: typeof (raw && raw.pending) === 'string' ? raw.pending : '',
      tier: typeof (raw && raw.tier) === 'string' ? raw.tier : 'unknown',
      limits: typeof (raw && raw.limits) === 'string' ? raw.limits : '',
    });
  }
  const bindings = [];
  const rawBindings = data && data.bindings;
  if (Array.isArray(rawBindings)) {
    for (const b of rawBindings) {
      if (!b || typeof b !== 'object') continue;
      const candidates = [];
      addressesIn(b.candidates, candidates);
      bindings.push({ role: String(b.role || ''), engine: lower(b.engine), candidates, reference: b.reference === true });
    }
  } else if (rawBindings && typeof rawBindings === 'object') {
    for (const [role, byEngine] of Object.entries(rawBindings)) {
      for (const [engine, value] of Object.entries(byEngine && typeof byEngine === 'object' ? byEngine : {})) {
        const candidates = [];
        addressesIn(value, candidates);
        bindings.push({ role, engine: lower(engine), candidates, reference: false });
      }
    }
  }
  const exclusions = data && Array.isArray(data.exclusions) ? data.exclusions.filter((x) => x && typeof x === 'object') : [];
  const roleBindings = [];
  const rawRoleBindings = data && data.role_bindings && typeof data.role_bindings === 'object' ? data.role_bindings.engines : null;
  if (rawRoleBindings && typeof rawRoleBindings === 'object') {
    for (const [engine, roles] of Object.entries(rawRoleBindings)) {
      if (!roles || typeof roles !== 'object') continue;
      for (const [role, spec] of Object.entries(roles)) {
        if (!spec || typeof spec !== 'object') continue;
        const def = spec.default && typeof spec.default === 'object' ? spec.default : {};
        const options = Array.isArray(spec.options) ? spec.options.filter((o) => o && typeof o === 'object') : [];
        roleBindings.push({
          engine: lower(engine),
          role: lower(role),
          defaultModel: String(def.model || '').trim(),
          defaultEffort: String(def.effort || '').trim(),
          defaultTier: String(def.tier || '').trim(),
          options: options.map((o) => ({
            model: String(o.model || '').trim(),
            effort: String(o.effort || '').trim(),
            tier: String(o.tier || '').trim(),
            reason: String(o.reason || '').trim(),
          })),
        });
      }
    }
  }
  const taskProfiles = [];
  const rawTaskProfiles = data && Array.isArray(data.task_profiles) ? data.task_profiles : [];
  for (const p of rawTaskProfiles) {
    if (!p || typeof p !== 'object') continue;
    const candidates = {};
    if (p.candidates && typeof p.candidates === 'object') {
      for (const [eng, addr] of Object.entries(p.candidates)) {
        candidates[lower(eng)] = String(addr || '').trim();
      }
    }
    taskProfiles.push({
      id: String(p.id || '').trim(),
      kind: String(p.kind || '').trim(),
      tier: String(p.tier || '').trim(),
      effort: String(p.effort || '').trim(),
      description: String(p.description || '').trim(),
      candidates,
    });
  }
  return { rows, notes, bindings, exclusions, roleBindings, taskProfiles, data };
}

function readRegistry(file) {
  const raw = readRegistryRaw(file);
  if (raw == null) return null;
  if (raw.error) return { error: raw.error };
  return toRegistry(raw.data);
}

/** Whether a row is named by any readable source of its engine (an enabled entry). */
function rowInSources(row, sources) {
  return sources.some(({ adapter, src }) => src.ok
    && adapter.engine === row.engine
    && src.entries.some((e) => !e.disabled && entryMatchesRow(adapter.parser, row, e)));
}

// ---- the view: build, parse, compare ---------------------------------------------------------

function cell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return s === '' ? 'unknown' : s.replace(/\r?\n/g, ' ').replace(/\|/g, '/');
}

function tableRow(cells) { return '| ' + cells.join(' | ') + ' |'; }
function tableHead(headers) { return tableRow(headers) + '\n' + tableRow(headers.map(() => '---')); }

/** The human view's sections from the registry data: [{heading, header, rows, compare, identity}]. */
function expectedSections(data) {
  const engines = Array.isArray(data && data.engines) ? data.engines : [];
  const models = Array.isArray(data && data.models) ? data.models : [];
  const bindings = Array.isArray(data && data.bindings) ? data.bindings : [];
  const exclusions = Array.isArray(data && data.exclusions) ? data.exclusions : [];
  const gaps = Array.isArray(data && data.gaps) ? data.gaps : [];
  const h = VIEW_HEADERS;
  const sections = [
    {
      heading: VIEW_TEXT.engines, header: h.engines, compare: [1, 2, 3, 4, 5], identity: 1,
      rows: engines.map((e) => [cell(e.id), cell(e.status), cell(e.adapter), cell(e.plan), cell(e.default_model), cell(e.checked), cell(e.source)]),
    },
    {
      heading: VIEW_TEXT.models, header: h.models, compare: [1, 2, 5, 7, 10, 13], identity: 1,
      rows: models.map((m) => [cell(m.key || m.address), cell(m.address), cell(m.engine), cell(m.plan), cell(m.kind), cell(m.tier),
        cell(m.strengths), cell(m.price_class), cell(m.levels || m.level), cell(m.limits), cell(m.status), cell(m.status_date),
        cell(m.source), m.reference === true ? VIEW_TEXT.noRef : (m.candidate === true ? VIEW_TEXT.yes : VIEW_TEXT.no)]),
    },
    {
      heading: VIEW_TEXT.bindings, header: h.bindings, compare: [2], identity: 2,
      rows: bindings.map((b) => [cell(b.role), cell(b.engine), cell((b.candidates || []).join('; ')), cell(b.reason), cell(b.checked)]),
    },
  ];
  const rbEngines = data && data.role_bindings && data.role_bindings.engines;
  if (rbEngines && typeof rbEngines === 'object') {
    const rbRows = [];
    for (const [engine, roles] of Object.entries(rbEngines)) {
      if (!roles || typeof roles !== 'object') continue;
      for (const [role, spec] of Object.entries(roles)) {
        if (!spec || typeof spec !== 'object') continue;
        const def = spec.default || {};
        const opts = Array.isArray(spec.options)
          ? spec.options.map((o) => o.model + ' (' + (o.effort || 'unknown') + '/' + (o.tier || 'unknown') + ')').join('; ')
          : '';
        rbRows.push([cell(engine), cell(role), cell(def.model), cell(def.effort), cell(def.tier), cell(opts)]);
      }
    }
    sections.push({
      heading: VIEW_TEXT.roleBindings, header: h.roleBindings, compare: [2, 3, 4, 5], identity: 2,
      rows: rbRows,
    });
  }
  if (data && Array.isArray(data.task_profiles)) {
    const tpRows = data.task_profiles.map((p) => {
      const cands = p.candidates && typeof p.candidates === 'object'
        ? Object.entries(p.candidates).map(([k, v]) => k + ': ' + v).join('; ')
        : '';
      return [cell(p.id), cell(p.kind), cell(p.tier), cell(p.effort), cell(cands), cell(p.description)];
    });
    sections.push({
      heading: VIEW_TEXT.taskProfiles, header: h.taskProfiles, compare: [1, 2, 3, 4], identity: 1,
      rows: tpRows,
    });
  }
  sections.push(
    {
      heading: VIEW_TEXT.exclusions, header: h.exclusions, compare: [1, 2], identity: 1,
      rows: exclusions.map((x) => [cell(x.id), cell(x.zone || x.engine), cell((x.files || []).join('; ')), cell(x.reason)]),
    },
    {
      heading: VIEW_TEXT.gaps, header: h.gaps, compare: [], identity: 1,
      rows: gaps.map((g) => [cell(g.field), cell(g.scope), cell(g.searched), cell(g.value)]),
    }
  );
  return sections;
}

/** The view text rebuilt from the registry data; unknown sections of the old text are kept. */
function viewText(data, existing) {
  const reg = (data && data.registry) || {};
  const pre = [
    VIEW_TEXT.title,
    '',
    VIEW_TEXT.source,
    VIEW_TEXT.version + (reg.version === undefined ? 'unknown' : reg.version) + VIEW_TEXT.round + (reg.round || 'unknown')
      + VIEW_TEXT.updated + (reg.updated || 'unknown') + '.',
    '> ' + (reg.price_rule || 'unknown'),
    '> ' + (reg.key_rule || 'unknown'),
  ].join('\n');
  const sections = expectedSections(data).map((s) => {
    let body = tableHead(s.header) + '\n' + s.rows.map(tableRow).join('\n');
    if (s.heading === VIEW_TEXT.engines) body += '\n\n' + VIEW_TEXT.engineLegend;
    if (s.heading === VIEW_TEXT.models) body += '\n\n' + VIEW_TEXT.statusLegend + '\n' + VIEW_TEXT.priceLegend;
    if (s.heading === VIEW_TEXT.bindings && (data.bindings || []).some((b) => b && b.reference === true)) body += '\n\n' + VIEW_TEXT.bindingNote;
    if (s.heading === VIEW_TEXT.roleBindings && data.role_bindings && data.role_bindings.policy) body += '\n\n> ' + data.role_bindings.policy;
    if (s.heading === VIEW_TEXT.exclusions) body = VIEW_TEXT.exclusionsNote + '\n\n' + body;
    return { heading: s.heading, body };
  });
  if (data && data.layer3_override && typeof data.layer3_override === 'object') {
    const l3 = data.layer3_override;
    const l3Lines = [];
    if (l3.unit) l3Lines.push('- **Unit:** `' + l3.unit + '`');
    if (l3.syntax) l3Lines.push('- **Format:** `' + l3.syntax + '`');
    if (l3.dispatcher_rule) l3Lines.push('- **Rule:** ' + l3.dispatcher_rule);
    const idx = sections.findIndex((s) => s.heading === VIEW_TEXT.exclusions);
    const l3Sec = { heading: VIEW_TEXT.layer3, body: l3Lines.join('\n') };
    if (idx >= 0) sections.splice(idx, 0, l3Sec);
    else sections.push(l3Sec);
  }
  if (!existing) {
    return [pre].concat(sections.map((s) => s.heading + '\n\n' + s.body)).join('\n\n') + '\n';
  }
  const old = splitSections(existing);
  const kept = old.sections.map((s) => ({ heading: s.heading, body: s.body }));
  for (const s of sections) {
    const i = kept.findIndex((k) => k.heading === s.heading);
    if (i >= 0) { kept[i] = s; continue; }
    const prev = sections[sections.indexOf(s) - 1];
    let at = kept.length;
    if (prev) { const j = kept.findIndex((k) => k.heading === prev.heading); if (j >= 0) at = j + 1; }
    kept.splice(at, 0, s);
  }
  const head = old.preamble.trim() ? old.preamble.trim() : pre;
  return [head].concat(kept.map((s) => s.heading + '\n\n' + s.body)).join('\n\n') + '\n';
}

function splitSections(text) {
  const pre = [];
  const sections = [];
  let current = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (/^##\s+/.test(line)) {
      if (current) sections.push(current);
      current = { heading: line.trim(), lines: [] };
    } else if (current) current.lines.push(line);
    else pre.push(line);
  }
  if (current) sections.push(current);
  return {
    preamble: pre.join('\n').replace(/\s+$/, ''),
    sections: sections.map((s) => ({
      heading: s.heading,
      body: s.lines.join('\n').replace(/^\s*\n/, '').replace(/\s+$/, ''),
    })),
  };
}

function tableOf(body) {
  let header = null;
  const rows = [];
  for (const raw of String(body || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|')) continue;
    const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((s) => s.trim());
    if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue;
    if (!header) { header = cells; continue; }
    rows.push(cells);
  }
  return { header, rows };
}

/** The view's findings: a missing section, a wrong column set, a missing/extra/stale row. */
function compareView(data, viewFile) {
  const out = [];
  const name = viewFile;
  let text = null;
  try { text = fs.readFileSync(viewFile, 'utf8'); } catch { /* absent */ }
  if (text == null) {
    return [{ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + name + ' - expected: the built human view of the registry; actual: absent' }];
  }
  const parsed = new Map(splitSections(text).sections.map((s) => [s.heading, tableOf(s.body)]));
  for (const s of expectedSections(data)) {
    const got = parsed.get(s.heading);
    if (!got) {
      out.push({ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + s.heading + ' - expected: the section in ' + name + '; actual: absent' });
      continue;
    }
    if (!got.header || got.header.join('/') !== s.header.join('/')) {
      out.push({ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + s.heading + ' - expected: columns ' + s.header.join(', ')
        + '; actual: ' + (got.header ? got.header.join(', ') : 'no header') });
    }
    const keyOf = (row) => row.slice(0, s.identity).join(' / ');
    const gotRows = new Map(got.rows.map((r) => [keyOf(r), r]));
    for (const row of s.rows) {
      const id = keyOf(row);
      const g = gotRows.get(id);
      if (!g) {
        out.push({ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + id + ' (' + s.heading + ') - expected: the row; actual: absent' });
        continue;
      }
      gotRows.delete(id);
      for (const i of s.compare) {
        if (String(g[i] === undefined ? '' : g[i]) === String(row[i])) continue;
        out.push({ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + id + ' - expected: ' + s.header[i] + ' ' + row[i]
          + '; actual: ' + (g[i] === undefined ? 'absent' : g[i]) });
      }
    }
    for (const id of gotRows.keys()) {
      out.push({ label: LABEL_VIEW, text: LABEL_VIEW + ': ' + id + ' (' + s.heading + ') - expected: no such row in the registry; actual: in the view' });
    }
  }
  return out;
}

// ---- the check ---------------------------------------------------------------------------------

/** The whole diff: findings (each with the label, the address, expected and actual), source lines.
 *  viewFile - the view to compare, or null for no view comparison (a fixture run without --view). */
function check({ registryFile, sourceDir, root, viewFile }) {
  const registry = readRegistry(registryFile);
  if (registry == null) return { refused: 'the registry is absent or unreadable: ' + registryFile };
  if (registry.error) return { refused: registry.error + ': ' + registryFile };

  const findings = [];
  const lines = [];
  const byAddress = new Map(registry.rows.map((r) => [lower(r.address), r]));
  for (const note of registry.notes) {
    findings.push({ label: 'row', text: 'row #' + note.index + ' - expected: address and engine; actual: '
      + (note.address || 'no address') + ' / ' + (note.engine || 'no engine') });
  }

  const sources = ADAPTERS.map((adapter) => ({ adapter, src: readSource(adapter, sourceDir, root) }));
  const enginesWithSource = new Set(sources.filter((s) => s.src.ok).map((s) => s.adapter.engine));

  // bindings: every named address must be a row and, when its engine has a readable source, be in it
  for (const b of registry.bindings) {
    const seen = new Set();
    for (const address of b.candidates) {
      if (seen.has(lower(address))) continue;
      seen.add(lower(address));
      const row = byAddress.get(lower(address));
      if (!row) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + address + ' - expected: a row in the registry; actual: named by binding '
          + b.role + '/' + b.engine + ', no row' });
        continue;
      }
      if (enginesWithSource.has(row.engine) && !rowInSources(row, sources)) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + address + ' (engine ' + row.engine
          + ') - expected: in the adapter output of the engine; actual: named by binding ' + b.role + '/' + b.engine
          + ', absent from every readable source' });
      }
    }
  }

  // Layer-2 role_bindings: every default and option model must exist in models, and default must be in Kit-equipped options
  for (const rb of registry.roleBindings) {
    if (!rb.defaultModel) {
      findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': role_bindings.' + rb.engine + '.' + rb.role
        + ' - expected: default.model; actual: empty' });
    } else {
      const defRow = byAddress.get(lower(rb.defaultModel));
      if (!defRow) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + rb.defaultModel + ' - expected: a row in the registry; actual: named by role_bindings '
          + rb.engine + '.' + rb.role + '.default, no row' });
      } else if (enginesWithSource.has(defRow.engine) && !rowInSources(defRow, sources)) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + rb.defaultModel + ' (engine ' + defRow.engine
          + ') - expected: in the adapter output; actual: named by role_bindings ' + rb.engine + '.' + rb.role + '.default, absent from source' });
      }
      if (!rb.options.some((o) => lower(o.model) === lower(rb.defaultModel))) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': role_bindings.' + rb.engine + '.' + rb.role
          + ' - expected: default.model ' + rb.defaultModel + ' in Kit options; actual: not in options' });
      }
    }
    for (const opt of rb.options) {
      const optRow = byAddress.get(lower(opt.model));
      if (!optRow) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + opt.model + ' - expected: a row in the registry; actual: named by role_bindings '
          + rb.engine + '.' + rb.role + '.options, no row' });
      } else if (enginesWithSource.has(optRow.engine) && !rowInSources(optRow, sources)) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + opt.model + ' (engine ' + optRow.engine
          + ') - expected: in the adapter output; actual: named by role_bindings ' + rb.engine + '.' + rb.role + '.options, absent from source' });
      }
    }
  }

  // Layer-2 task_profiles: every candidate address must exist in models
  for (const tp of registry.taskProfiles) {
    if (!tp.id || !tp.kind || !tp.tier || !tp.effort) {
      findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': task_profiles.' + (tp.id || '?')
        + ' - expected: id, kind, tier, effort; actual: incomplete' });
    }
    for (const [eng, addr] of Object.entries(tp.candidates)) {
      const candRow = byAddress.get(lower(addr));
      if (!candRow) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + addr + ' - expected: a row in the registry; actual: named by task_profiles.'
          + tp.id + '.' + eng + ', no row' });
      } else if (enginesWithSource.has(candRow.engine) && !rowInSources(candRow, sources)) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + addr + ' (engine ' + candRow.engine
          + ') - expected: in the adapter output; actual: named by task_profiles.' + tp.id + '.' + eng + ', absent from source' });
      }
    }
  }

  const byEngine = new Map();
  for (const r of registry.rows) {
    if (!byEngine.has(r.engine)) byEngine.set(r.engine, []);
    byEngine.get(r.engine).push(r);
  }
  const matched = new Set();
  const tracked = new Set(registry.rows.map((r) => lower(r.model)));
  const declared = new Map();
  for (const r of registry.rows) {
    if (!r.provider) continue;
    if (!declared.has(r.engine)) declared.set(r.engine, new Set());
    declared.get(r.engine).add(lower(r.provider));
  }

  for (const { adapter, src } of sources) {
    if (!src.ok) {
      lines.push(adapter.engine + '/' + adapter.id + ': ' + LABEL_NO_DATA + ' (' + src.shown + ')');
      continue;
    }
    lines.push(adapter.engine + '/' + adapter.id + ': ' + src.shown);
    const rows = byEngine.get(adapter.engine) || [];
    const claimed = new Set();
    for (const row of rows) {
      const hit = src.entries.find((e) => !e.disabled && entryMatchesRow(adapter.parser, row, e));
      if (!hit) continue;
      claimed.add(hit.key);
      matched.add(lower(row.address));
      if (adapter.parser === 'gocost' && row.rates && hit.rates) {
        const diff = ['input', 'cache', 'output'].filter((k) => Number(row.rates[k]) !== Number(hit.rates[k]));
        if (diff.length) {
          findings.push({ label: LABEL_PRICE, text: LABEL_PRICE + ': ' + row.address + ' - expected: '
            + diff.map((k) => k + ' ' + row.rates[k]).join(', ') + ' (registry); actual: '
            + diff.map((k) => k + ' ' + hit.rates[k]).join(', ') + ' (go-cost)' });
        }
      }
    }
    // the keeping rule: appeared only for a tracked model at a new address of a declared provider
    const provs = declared.get(adapter.engine) || new Set();
    for (const e of src.entries) {
      if (e.disabled || claimed.has(e.key)) continue;
      if (!e.provider || !provs.has(e.provider) || !tracked.has(e.model)) continue;
      findings.push({ label: LABEL_APPEARED, text: LABEL_APPEARED + ': ' + e.key + ' (engine ' + adapter.engine
        + ') - expected: a row in the registry; actual: a tracked model at a new address, no row' });
    }
  }

  for (const [engine, rows] of byEngine) {
    if (!enginesWithSource.has(engine)) continue; // no readable source - no data, never "missing"
    const seen = new Set();
    for (const row of rows) {
      const k = lower(row.address);
      if (seen.has(k) || row.status === 'absent') continue;
      seen.add(k);
      if (!matched.has(k)) {
        const names = ADAPTERS.filter((a) => a.engine === engine).map((a) => a.id).join(', ');
        findings.push({ label: LABEL_MISSING, text: LABEL_MISSING + ': ' + row.address + ' (engine ' + engine
          + ') - expected: in the adapter output (' + names + '); actual: absent from every readable source of the engine' });
      }
    }
  }

  const seenPending = new Set();
  for (const row of registry.rows) {
    if (!row.pending) continue;
    const k = lower(row.address);
    if (seenPending.has(k)) continue;
    seenPending.add(k);
    findings.push({ label: LABEL_PENDING, text: LABEL_PENDING + ': ' + row.address + ' (engine ' + row.engine
      + ') - expected: the human\'s confirmation on the round, which removes the pending mark; actual: pending since '
      + row.pending + ' (status ' + (row.status || 'unknown') + ')' });
  }

  // The view: named explicitly, or the living one - never by a fixture run.
  if (viewFile) findings.push(...compareView(registry.data, viewFile));

  const missing = findings.filter((f) => f.label === LABEL_MISSING).length;
  lines.push('summary: rows ' + (registry.rows.length - missing) + '/' + registry.rows.length + ', findings ' + findings.length
    + ', sources ' + enginesWithSource.size + '/' + new Set(ADAPTERS.map((a) => a.engine)).size);
  return { findings, lines };
}

// ---- the round's diff, written into the registry ------------------------------------------------

/** Writes the round's diff into the registry: unconfirmed new addresses, absent missing rows. */
function refresh({ registryFile, sourceDir, root, date }) {
  const raw = readRegistryRaw(registryFile);
  if (raw == null) return { refused: 'the registry is absent or unreadable: ' + registryFile };
  if (raw.error) return { refused: raw.error + ': ' + registryFile };
  const data = raw.data;
  const registry = toRegistry(data);
  if (registry.error) return { refused: registry.error + ': ' + registryFile };
  const rows = registry.rows;
  const byAddress = new Map(rows.map((r) => [lower(r.address), r]));
  const sources = ADAPTERS.map((adapter) => ({ adapter, src: readSource(adapter, sourceDir, root) })).filter((s) => s.src.ok);
  const changes = [];
  const findings = [];

  const enginesWithSource = new Set(sources.map((s) => s.adapter.engine));
  for (const b of registry.bindings) {
    const seen = new Set();
    for (const address of b.candidates) {
      if (seen.has(lower(address))) continue;
      seen.add(lower(address));
      const row = byAddress.get(lower(address));
      if (!row || !enginesWithSource.has(row.engine)) continue;
      if (!rowInSources(row, sources)) {
        findings.push({ label: LABEL_BINDING, text: LABEL_BINDING + ': ' + address + ' (engine ' + row.engine
          + ') - expected: in the adapter output of the engine; actual: named by binding ' + b.role + '/' + b.engine
          + ', absent from every readable source' });
      }
    }
  }

  const matched = new Set();
  for (const { adapter, src } of sources) {
    for (const row of rows.filter((r) => r.engine === adapter.engine)) {
      if (src.entries.some((e) => !e.disabled && entryMatchesRow(adapter.parser, row, e))) matched.add(lower(row.address));
    }
  }

  // absent: a row missing from every readable source of its engine, or only marked disabled there
  const rawModels = Array.isArray(data) ? data : data.models;
  for (const { adapter } of sources) {
    const seen = new Set();
    for (const row of rows.filter((r) => r.engine === adapter.engine)) {
      const k = lower(row.address);
      if (seen.has(k) || matched.has(k) || row.status === 'absent') continue;
      seen.add(k);
      const rawRow = rawModels.find((m) => m && typeof m === 'object'
        && lower(String(m.address || m.id || '')) === k && lower(String(m.engine || '')) === row.engine);
      if (!rawRow) continue;
      rawRow.status = 'absent';
      rawRow.pending = date;
      changes.push('absent ' + row.address + ' (engine ' + row.engine + ', pending ' + date + ')');
    }
  }

  // added: a tracked model at a new address or plan of a declared provider
  const tracked = new Set(rows.map((r) => lower(r.model)));
  const declared = new Map();
  for (const r of rows) {
    if (!r.provider) continue;
    if (!declared.has(r.engine)) declared.set(r.engine, new Set());
    declared.get(r.engine).add(lower(r.provider));
  }
  const added = new Set();
  for (const { adapter, src } of sources) {
    const provs = declared.get(adapter.engine) || new Set();
    const claimed = new Set();
    for (const row of rows.filter((r) => r.engine === adapter.engine)) {
      const hit = src.entries.find((e) => !e.disabled && entryMatchesRow(adapter.parser, row, e));
      if (hit) claimed.add(hit.key);
    }
    for (const e of src.entries) {
      if (e.disabled || claimed.has(e.key)) continue;
      if (!e.provider || !provs.has(e.provider) || !tracked.has(e.model)) continue;
      if (byAddress.has(e.key) || added.has(e.key)) continue;
      added.add(e.key);
      rawModels.push({
        key: e.address + ' @ unknown',
        address: e.address,
        engine: adapter.engine,
        plan: 'unknown',
        kind: 'unknown',
        tier: 'unknown',
        strengths: 'unknown',
        price_class: 'unknown',
        levels: 'unknown',
        limits: VIEW_TEXT.newLimits + adapter.id + ' ' + date + VIEW_TEXT.newLimitsTail,
        status: 'unconfirmed',
        status_date: date,
        source: src.shown + ' (' + date + '): ' + VIEW_TEXT.newSource,
        candidate: false,
        reference: false,
        pending: date,
      });
      changes.push('added ' + e.address + ' (engine ' + adapter.engine + ', unconfirmed, pending ' + date + ')');
    }
  }

  if (changes.length) {
    fs.writeFileSync(registryFile, JSON.stringify(data, null, 2) + '\n');
  }
  const lines = changes.map((c) => 'refresh: ' + c);
  lines.push('refresh: added ' + added.size + ', absent ' + (changes.length - added.size) + ', rows ' + rawModels.length);
  return { changes, lines, findings };
}

/** Rebuilds the human view from the registry, keeping the sections it does not generate. */
function syncView({ registryFile, viewFile, root }) {
  const raw = readRegistryRaw(registryFile);
  if (raw == null) return { refused: 'the registry is absent or unreadable: ' + registryFile };
  if (raw.error) return { refused: raw.error + ': ' + registryFile };
  const registry = toRegistry(raw.data);
  if (registry.error) return { refused: registry.error + ': ' + registryFile };
  const file = viewFile || path.join(root, 'project', 'config', 'MODELS.md');
  let existing = null;
  try { existing = fs.readFileSync(file, 'utf8'); } catch { /* a fresh view */ }
  const text = viewText(raw.data, existing);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  const counts = expectedSections(raw.data).map((s) => s.rows.length);
  return { written: file, lines: ['view: wrote ' + display(file, root) + ' (engines ' + counts[0] + ', models ' + counts[1]
    + ', bindings ' + counts[2] + ', exclusions ' + counts[3] + ', gaps ' + counts[4] + ')'] };
}

// ---- the catalog -------------------------------------------------------------------------------

function frontmatterOf(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(text || ''));
  return m ? m[1] : '';
}

function fieldOf(fm, name) {
  const m = new RegExp('^' + name + ':\\s*(.+)$', 'm').exec(fm);
  return m ? m[1].trim() : '';
}

/** role -> model -> tier of one engine's run profiles; the canon model as a reference when it differs.
 *  With an engine id the roles are also checked against the registry's rows of that engine. */
function catalog(engineId, root, registryFile) {
  let dir;
  if (engineId) {
    const engines = require(path.join(root, '.forma', 'dashboard', 'lib', 'engines.cjs'));
    const adapter = engines.loadAdapters(root).find((x) =>
      [engines.idOf(x), x.engine, x.spendTag, x.dir && String(x.dir).replace(/^\./, '')].includes(engineId));
    if (!adapter) return { problem: 'unknown engine: ' + engineId };
    dir = engines.resolveRel(root, engines.sourcesOf(adapter).runRolesDir);
  } else {
    dir = path.join(root, '.claude', 'agents', 'run');
  }
  if (!fs.existsSync(dir)) return { problem: 'the profiles directory is absent: ' + dir };
  const canonDir = path.join(root, '.claude', 'agents', 'run');
  const out = ['catalog: ' + dir];
  const findings = [];
  const roles = [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  for (const f of files) {
    const fm = frontmatterOf(fs.readFileSync(path.join(dir, f), 'utf8'));
    const name = fieldOf(fm, 'name') || f.replace(/\.md$/, '');
    const model = fieldOf(fm, 'model') || '(none)';
    const tier = fieldOf(fm, 'tier') || '(none)';
    out.push(name + ' | ' + model + ' | ' + tier);
    roles.push({ name, model, tier });
    if (engineId && fs.existsSync(path.join(canonDir, f))) {
      const cfm = frontmatterOf(fs.readFileSync(path.join(canonDir, f), 'utf8'));
      const cmodel = fieldOf(cfm, 'model');
      if (cmodel && lower(cmodel) !== lower(model)) {
        out.push('  canon: ' + name + ' | ' + cmodel + ' | ' + (fieldOf(cfm, 'tier') || '(none)'));
      }
    }
  }
  if (!engineId) {
    out.push('summary: profiles ' + files.length);
    const regPath = registryFile || path.join(root, 'project', 'config', 'models.json');
    const reg = readRegistry(regPath);
    if (reg && !reg.error) {
      if (reg.roleBindings && reg.roleBindings.length) {
        for (const rb of reg.roleBindings) {
          out.push('role_binding: ' + rb.engine + '.' + rb.role + ' | ' + rb.defaultModel + ' | ' + rb.defaultEffort + ' | ' + rb.defaultTier
            + ' | options=' + rb.options.map((o) => o.model).join(', '));
        }
      }
      if (reg.taskProfiles && reg.taskProfiles.length) {
        for (const tp of reg.taskProfiles) {
          const cands = Object.entries(tp.candidates).map(([k, v]) => k + '=' + v).join(', ');
          out.push('task_profile: ' + tp.id + ' | ' + tp.kind + ' | ' + tp.tier + ' | ' + tp.effort + ' | ' + cands);
        }
      }
    }
    return { lines: out, findings };
  }
  const registry = readRegistry(registryFile || path.join(root, 'project', 'config', 'models.json'));
  if (registry == null) return { problem: 'the registry is absent or unreadable: ' + (registryFile || path.join(root, 'project', 'config', 'models.json')) };
  if (registry.error) return { problem: registry.error + ': ' + (registryFile || path.join(root, 'project', 'config', 'models.json')) };
  const rows = registry.rows.filter((r) => lower(r.engine) === lower(engineId));
  const named = new Set();
  let outside = 0;
  for (const role of roles) {
    const m = lower(role.model);
    const hit = rows.find((r) => lower(r.address) === m || lower(r.model) === m);
    if (hit) { named.add(lower(hit.address)); continue; }
    outside += 1;
    findings.push({ label: 'catalog', text: 'role outside the registry: ' + role.name + ' - expected: a row of engine '
      + engineId + ' naming ' + role.model + '; actual: no row names it' });
  }
  let unused = 0;
  for (const row of rows) {
    if (named.has(lower(row.address))) continue;
    unused += 1;
    findings.push({ label: 'catalog', text: 'row unused: ' + row.address + ' (engine ' + engineId
      + ') - expected: named by a run profile; actual: no profile names it' });
  }
  out.push('summary: profiles ' + files.length + ', outside the registry ' + outside + ', rows unused ' + unused);
  if (registry.roleBindings && registry.roleBindings.length) {
    for (const rb of registry.roleBindings.filter((x) => lower(x.engine) === lower(engineId))) {
      out.push('role_binding: ' + rb.engine + '.' + rb.role + ' | ' + rb.defaultModel + ' | ' + rb.defaultEffort + ' | ' + rb.defaultTier
        + ' | options=' + rb.options.map((o) => o.model).join(', '));
    }
  }
  if (registry.taskProfiles && registry.taskProfiles.length) {
    for (const tp of registry.taskProfiles) {
      const cand = tp.candidates[lower(engineId)];
      if (cand) out.push('task_profile: ' + tp.id + ' | ' + tp.kind + ' | ' + tp.tier + ' | ' + tp.effort + ' | ' + cand);
    }
  }
  return { lines: out, findings };
}

// ---- self-test: fixtures in the resolved temp base, the same commands the session runs ----

function tempBase() {
  const base = process.env.FORMA_TEST_TMP && fs.existsSync(process.env.FORMA_TEST_TMP) ? process.env.FORMA_TEST_TMP : os.tmpdir();
  return fs.mkdtempSync(path.join(base, 'model-catalog-'));
}

function selfTest() {
  const { spawnSync } = require('child_process');
  let failed = 0;
  let passed = 0;
  const ok = (name, cond, detail) => {
    if (cond) passed += 1; else failed += 1;
    console.log((cond ? 'ok  ' : 'FAIL') + ' ' + name + (cond || !detail ? '' : ' -- ' + detail));
  };
  const dir = tempBase();
  const cli = (...args) => spawnSync(process.execPath, [__filename, ...args], { encoding: 'utf8', cwd: dir });
  const FIXTURE_DATE = '2000-01-' + '01';

  const RATE_A = { input: 0.15, cache: 0.003, output: 0.6 };
  const meta = { title: 'fixture', version: 1, round: 'fixture', updated: 'fixture', price_rule: 'fixture price rule', key_rule: 'fixture key rule' };
  const rowOf = (address, engine, extra) => Object.assign({
    key: address + ' @ fixture', address, engine, plan: 'unknown', kind: 'text', tier: 'standard', strengths: 'unknown',
    price_class: 'metered', levels: 'unknown', limits: 'fixture limits', status: 'available', status_date: 'fixture',
    source: 'fixture source', candidate: true, reference: false,
  }, extra || {});
  const CONSISTENT = {
    registry: meta,
    engines: [{ id: 'zcode', status: 'active', adapter: 'fixture', adapter_output: 'fixture', plan: 'unknown', default_model: 'unknown', checked: 'fixture', source: 'fixture' }],
    models: [rowOf('prov-a/model-one', 'zcode', { rates: RATE_A }), rowOf('prov-a/model-two', 'zcode', { tier: 'light' }),
      rowOf('agy/model-three', 'antigravity'), rowOf('agy/model-four', 'antigravity')],
    bindings: [{ role: 'run', engine: 'zcode', candidates: ['prov-a/model-one', 'prov-a/model-two'], reason: 'fixture', source: 'fixture', checked: 'fixture' }],
  };
  const DIVERGENT = {
    registry: meta,
    engines: CONSISTENT.engines,
    models: [rowOf('prov-a/model-one', 'zcode', { rates: { input: 0.99, cache: 0.003, output: 0.6 } }), rowOf('prov-a/model-phantom', 'zcode'),
      rowOf('agy/model-three', 'antigravity'), rowOf('agy/model-four', 'antigravity')],
  };
  const APPEAR = {
    registry: meta,
    engines: CONSISTENT.engines,
    models: [rowOf('prov-a/model-one', 'zcode'), rowOf('prov-b/model-two', 'zcode', { plan: 'second' }), rowOf('prov-b/model-three', 'zcode')],
  };
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  };
  const syncView = (registry, view) => cli('--sync-view', '--registry', registry, '--view', view);
  try {
    const reg = path.join(dir, 'registry.json');
    const regDiv = path.join(dir, 'registry-divergent.json');
    const regAppear = path.join(dir, 'registry-appear.json');
    const src = path.join(dir, 'sources');
    const view = path.join(dir, 'mods', 'MODELS.md');
    write(reg, CONSISTENT);
    write(regDiv, DIVERGENT);
    write(regAppear, APPEAR);
    write(path.join(src, 'zcode-listmodels.txt'), '# fixture\nprov-a/model-one [current]\nprov-a/model-two\n');
    write(path.join(src, 'zcode-gocost.json'), { fetchedAt: 'fixture', models: { 'model-one': RATE_A } });
    write(path.join(src, 'antigravity-agy.txt'), '# fixture\nmodel-three\nmodel-four\n');

    // 1. consistent: exit 0, no findings, both sources read; the view pair in agreement
    syncView(reg, view);
    let r = cli('--check', '--registry', reg, '--source', src, '--view', view);
    ok('consistent: exit 0', r.status === 0, r.stderr || r.stdout);
    ok('consistent: no findings, both sources read', /findings 0/.test(r.stdout) && /zcode\/zcode-listmodels: /.test(r.stdout) && /antigravity\/antigravity-agy: /.test(r.stdout), r.stdout);
    ok('consistent: the source path is printed relative to the root', r.stdout.includes('zcode/zcode-listmodels: sources/zcode-listmodels.txt'), r.stdout);

    // 2. divergent: exit 1, the missing and price labels with the addresses and expected values
    syncView(regDiv, view);
    r = cli('--check', '--registry', regDiv, '--source', src, '--view', view);
    ok('divergent: exit 1', r.status === 1, 'status ' + r.status);
    ok('divergent: missing names the address and the expected adapter',
      r.stdout.includes(LABEL_MISSING) && r.stdout.includes('prov-a/model-phantom') && r.stdout.includes('expected: in the adapter output'), r.stdout);
    ok('divergent: price names the address, expected and actual',
      r.stdout.includes(LABEL_PRICE) && r.stdout.includes('prov-a/model-one') && r.stdout.includes('input 0.99 (registry)') && r.stdout.includes('input 0.15 (go-cost)'), r.stdout);

    // 3. source-less engine: the no-data line, the rows are not called missing, exit 0
    const src2 = path.join(dir, 'sources2');
    write(path.join(src2, 'zcode-listmodels.txt'), 'prov-a/model-one\nprov-a/model-two\n');
    syncView(reg, view);
    r = cli('--check', '--registry', reg, '--source', src2, '--view', view);
    ok('source-less: exit 0', r.status === 0, r.stderr || r.stdout);
    ok('source-less: the no-data line names the engine and adapter',
      r.stdout.includes('antigravity/antigravity-agy: ' + LABEL_NO_DATA), r.stdout);
    ok('source-less: antigravity rows are not called missing', !r.stdout.includes(LABEL_MISSING), r.stdout);

    // 4. absent registry: refusal, exit 2, nothing on stdout
    r = cli('--check', '--registry', path.join(dir, 'absent.json'), '--view', view);
    ok('absent registry: exit 2, no stdout', r.status === 2 && r.stdout === '', 'status ' + r.status + ' stdout ' + r.stdout);

    // 5. binding naming an unknown address: a binding finding
    const regB = path.join(dir, 'registry-binding.json');
    write(regB, { registry: meta, models: [rowOf('prov-a/model-one', 'zcode')], bindings: [{ role: 'run', engine: 'zcode', candidates: ['prov-a/model-one', 'prov-a/model-ghost'] }] });
    syncView(regB, view);
    r = cli('--check', '--registry', regB, '--source', src2, '--view', view);
    ok('binding: exit 1 and the unknown address named',
      r.status === 1 && r.stdout.includes(LABEL_BINDING) && r.stdout.includes('prov-a/model-ghost'), r.stdout);

    // 6. the keeping rule: a tracked model at a new address is appeared; an untracked model of the
    //    same provider is not; a vanished row is missing
    const srcA = path.join(dir, 'sources-appear');
    write(path.join(srcA, 'zcode-listmodels.txt'), 'prov-a/model-one\nprov-b/model-two\nprov-b/model-one\nprov-b/model-four\n');
    syncView(regAppear, view);
    r = cli('--check', '--registry', regAppear, '--source', srcA, '--view', view);
    ok('keeping: exit 1', r.status === 1, 'status ' + r.status);
    ok('keeping: the tracked model at a new address is appeared',
      r.stdout.includes(LABEL_APPEARED) && r.stdout.includes('prov-b/model-one'), r.stdout);
    ok('keeping: the untracked model of the same provider is not a finding', !r.stdout.includes('prov-b/model-four'), r.stdout);
    ok('keeping: the vanished row is missing', r.stdout.includes(LABEL_MISSING) && r.stdout.includes('prov-b/model-three'), r.stdout);

    // 7. refresh on the fixture: unconfirmed and absent written, check red by pending until the human
    r = cli('--refresh', '--registry', regAppear, '--source', srcA, '--date', FIXTURE_DATE);
    ok('refresh: exit 0 and the changes named', r.status === 0 && /refresh: added 1/.test(r.stdout) && r.stdout.includes('prov-b/model-one'), r.stdout);
    const refreshed = JSON.parse(fs.readFileSync(regAppear, 'utf8'));
    const addedRow = refreshed.models.find((m) => m.address === 'prov-b/model-one');
    ok('refresh: the new address is a row, unconfirmed, not a candidate, pending',
      addedRow && addedRow.status === 'unconfirmed' && addedRow.candidate === false && addedRow.pending === FIXTURE_DATE, JSON.stringify(addedRow));
    const goneRow = refreshed.models.find((m) => m.address === 'prov-b/model-three');
    ok('refresh: the vanished row is absent with the date', goneRow && goneRow.status === 'absent' && goneRow.pending === FIXTURE_DATE, JSON.stringify(goneRow));
    syncView(regAppear, view);
    r = cli('--check', '--registry', regAppear, '--source', srcA, '--view', view);
    ok('refresh: check stays red by pending, two addresses named',
      r.status === 1 && r.stdout.split(LABEL_PENDING).length - 1 === 2 && r.stdout.includes('prov-b/model-one') && r.stdout.includes('prov-b/model-three'), r.stdout);
    ok('refresh: the appeared and the missing findings are gone',
      !r.stdout.includes(LABEL_APPEARED) && !r.stdout.includes(LABEL_MISSING), r.stdout);

    // 8. the view pair: a divergent cell is caught, --sync-view restores it
    syncView(reg, view);
    r = cli('--check', '--registry', reg, '--source', src, '--view', view);
    ok('view: a synced pair has no view finding', !r.stdout.includes(LABEL_VIEW), r.stdout);
    const broken = fs.readFileSync(view, 'utf8').replace('| light |', '| strong |');
    fs.writeFileSync(view, broken);
    r = cli('--check', '--registry', reg, '--source', src, '--view', view);
    ok('view: a divergent cell is a view finding with the address',
      r.status === 1 && r.stdout.includes(LABEL_VIEW) && r.stdout.includes('prov-a/model-two') && r.stdout.includes('strong'), r.stdout);
    syncView(reg, view);
    r = cli('--check', '--registry', reg, '--source', src, '--view', view);
    ok('view: --sync-view restores the pair', r.status === 0 && !r.stdout.includes(LABEL_VIEW), r.stdout);

    // 9. a fixture run is hermetic: --registry without --view reads no living view - a planted
    //    project/config/MODELS.md stays shut; --view named still catches it, and without --registry
    //    the living pair is still compared (the living view stays the default there)
    const liveConfig = path.join(dir, 'project', 'config');
    const liveView = path.join(liveConfig, 'MODELS.md');
    syncView(reg, view);
    write(path.join(liveConfig, 'models.json'), CONSISTENT);
    write(liveView, fs.readFileSync(view, 'utf8').replace('| light |', '| strong |'));
    r = cli('--check', '--registry', reg, '--source', src);
    ok('hermetic: a fixture run reads no living view', r.status === 0 && !r.stdout.includes(LABEL_VIEW), r.stderr || r.stdout);
    r = cli('--check', '--registry', reg, '--source', src, '--view', liveView);
    ok('hermetic: --view named still catches the divergence',
      r.status === 1 && r.stdout.includes(LABEL_VIEW) && r.stdout.includes('prov-a/model-two'), r.stdout);
    r = cli('--check', '--source', src);
    ok('hermetic: without --registry the living view is still compared',
      r.status === 1 && r.stdout.includes(LABEL_VIEW) && r.stdout.includes('prov-a/model-two'), r.stdout);

    // 10. catalog: the engine dir profiles with frontmatter models; a differing canon model gets a
    //    reference line; with an engine id the roles are checked against the registry's rows
    const profDir = path.join(dir, 'agents', 'run');
    write(path.join(profDir, 'run-demo.md'), '---\nname: run-demo\nmodel: glm-x\ntier: light\n---\nbody\n');
    write(path.join(dir, '.claude', 'agents', 'run', 'run-demo.md'), '---\nname: run-demo\nmodel: claude-y\ntier: light\n---\nbody\n');
    const enginesStub = path.join(dir, '.forma', 'dashboard', 'lib', 'engines.cjs');
    write(enginesStub, "module.exports = { loadAdapters: () => [{ engine: 'stub', spendTag: 'stub', dir: '.stub', sources: { runRolesDir: 'agents/run' } }], idOf: (x) => x.engine, sourcesOf: (x) => x.sources, resolveRel: (root, rel) => require('path').join(root, rel) };");
    const regCat = path.join(dir, 'project', 'config', 'models.json');
    write(regCat, { registry: meta, engines: [{ id: 'stub', status: 'active', adapter: 'fixture', plan: 'unknown', default_model: 'unknown', checked: 'fixture', source: 'fixture' }], models: [rowOf('prov/glm-x', 'stub')] });
    r = cli('--catalog', '--engine', 'stub', '--root', dir);
    ok('catalog: exit 0 and the role line printed', r.status === 0 && /run-demo \| glm-x \| light/.test(r.stdout), r.stderr || r.stdout);
    ok('catalog: the canon reference for a differing model', /canon: run-demo \|/.test(r.stdout), r.stdout);
    ok('catalog: the row is named by the role, the counters are zero',
      /outside the registry 0/.test(r.stdout) && /rows unused 0/.test(r.stdout) && /summary: profiles 1/.test(r.stdout), r.stdout);

    // role model changed in the fixture: a role outside the registry, the old row unused
    write(path.join(profDir, 'run-demo.md'), '---\nname: run-demo\nmodel: glm-y\ntier: light\n---\nbody\n');
    r = cli('--catalog', '--engine', 'stub', '--root', dir);
    ok('catalog: a role outside the registry is a finding naming the role and the model',
      r.status === 1 && r.stdout.includes('role outside the registry: run-demo') && r.stdout.includes('glm-y'), r.stdout);
    ok('catalog: the row no profile names is unused',
      /rows unused 1/.test(r.stdout) && r.stdout.includes('row unused: prov/glm-x'), r.stdout);

    // the registry row renamed to the role's model: nothing outside, nothing unused
    write(regCat, { registry: meta, engines: [{ id: 'stub', status: 'active', adapter: 'fixture', plan: 'unknown', default_model: 'unknown', checked: 'fixture', source: 'fixture' }], models: [rowOf('prov/glm-y', 'stub')] });
    r = cli('--catalog', '--engine', 'stub', '--root', dir);
    ok('catalog: a matching row makes the counters zero', r.status === 0 && /outside the registry 0/.test(r.stdout) && /rows unused 0/.test(r.stdout), r.stdout);

    // the row removed: the role is outside again, and there is no unused row left
    write(regCat, { registry: meta, engines: [], models: [] });
    r = cli('--catalog', '--engine', 'stub', '--root', dir);
    ok('catalog: without rows the role is outside, rows unused 0',
      r.status === 1 && /outside the registry 1/.test(r.stdout) && /rows unused 0/.test(r.stdout), r.stdout);

    // 11. layer-2 role_bindings and task_profiles: valid check + sync-view, invalid default not in options, unknown task_profile candidate, catalog rendering
    const regL2 = path.join(dir, 'registry-layer2.json');
    const L2_DATA = {
      registry: meta,
      engines: CONSISTENT.engines,
      models: CONSISTENT.models,
      bindings: CONSISTENT.bindings,
      role_bindings: {
        policy: 'fixture policy',
        engines: {
          zcode: {
            spec: { default: { model: 'prov-a/model-one', effort: 'high', tier: 'standard' }, options: [{ model: 'prov-a/model-one', effort: 'high', tier: 'standard' }] },
            kit: { default: { model: 'prov-a/model-two', effort: 'low', tier: 'light' }, options: [{ model: 'prov-a/model-two', effort: 'low', tier: 'light' }] },
            core: { default: { model: 'prov-a/model-one', effort: 'high', tier: 'standard' }, options: [{ model: 'prov-a/model-one', effort: 'high', tier: 'standard' }] },
            run: { default: { model: 'prov-a/model-one', effort: 'high', tier: 'standard' }, options: [{ model: 'prov-a/model-one', effort: 'high', tier: 'standard' }, { model: 'prov-a/model-two', effort: 'low', tier: 'light' }] },
          },
        },
      },
      task_profiles: [
        { id: 'draft', kind: 'text', tier: 'light', effort: 'low', description: 'fixture draft', candidates: { zcode: 'prov-a/model-two' } },
      ],
      layer3_override: { unit: '## Kit -> - Model:', syntax: '- Model: kind: text', dispatcher_rule: 'fixture rule' },
    };
    write(regL2, L2_DATA);
    syncView(regL2, view);
    r = cli('--check', '--registry', regL2, '--source', src, '--view', view);
    ok('layer2: valid role_bindings and task_profiles pass check and view sync', r.status === 0 && !r.stdout.includes(LABEL_VIEW), r.stderr || r.stdout);

    const viewTextL2 = fs.readFileSync(view, 'utf8');
    ok('layer2: MODELS.md renders role_bindings, task_profiles and layer3 sections',
      viewTextL2.includes(VIEW_TEXT.roleBindings) && viewTextL2.includes(VIEW_TEXT.taskProfiles) && viewTextL2.includes(VIEW_TEXT.layer3), 'missing section');

    // divergent task_profiles cell caught by --check
    fs.writeFileSync(view, viewTextL2.replace('| draft | text |', '| draft | code |'));
    r = cli('--check', '--registry', regL2, '--source', src, '--view', view);
    ok('layer2: divergent task_profiles cell caught as view finding', r.status === 1 && r.stdout.includes(LABEL_VIEW) && r.stdout.includes('draft'), r.stdout);

    // default not in options caught as binding finding
    const L2_BAD_DEF = JSON.parse(JSON.stringify(L2_DATA));
    L2_BAD_DEF.role_bindings.engines.zcode.spec.options = [{ model: 'prov-a/model-two', effort: 'low', tier: 'light' }];
    write(regL2, L2_BAD_DEF);
    syncView(regL2, view);
    r = cli('--check', '--registry', regL2, '--source', src, '--view', view);
    ok('layer2: default not in Kit options is caught as binding finding', r.status === 1 && r.stdout.includes(LABEL_BINDING) && r.stdout.includes('not in options'), r.stdout);

    // unknown task_profile candidate caught as binding finding
    const L2_BAD_TP = JSON.parse(JSON.stringify(L2_DATA));
    L2_BAD_TP.task_profiles[0].candidates.zcode = 'prov-a/model-missing';
    write(regL2, L2_BAD_TP);
    syncView(regL2, view);
    r = cli('--check', '--registry', regL2, '--source', src, '--view', view);
    ok('layer2: unknown task_profile candidate is caught as binding finding', r.status === 1 && r.stdout.includes(LABEL_BINDING) && r.stdout.includes('prov-a/model-missing'), r.stdout);

    // catalog prints role_bindings and task_profiles when present in registry
    write(regL2, L2_DATA);
    r = cli('--catalog', '--root', dir, '--registry', regL2);
    ok('layer2: --catalog prints role_binding and task_profile lines',
      r.status === 0 && r.stdout.includes('role_binding: zcode.spec') && r.stdout.includes('task_profile: draft'), r.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  if (failed) console.log('\nfailed: ' + failed);
  console.log('passed: ' + passed);
  process.exit(failed ? 1 : 0);
}

function readEnvPresence(root) {
  const out = {};
  try {
    const envPath = path.join(root, '.env');
    if (!fs.existsSync(envPath)) return out;
    const text = fs.readFileSync(envPath, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
      if (m) out[m[1]] = m[2].trim().length > 0;
    }
  } catch { /* ignore */ }
  return out;
}

function readGoCostRates(root) {
  const out = {};
  try {
    const p = path.join(root, '.zcode', '.state', 'go-cost-models.json');
    if (!fs.existsSync(p)) return out;
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (doc && doc.models && typeof doc.models === 'object') {
      for (const [id, r] of Object.entries(doc.models)) {
        if (r && typeof r === 'object') {
          out[id] = { input: Number(r.input || 0), cache: Number(r.cache || 0), output: Number(r.output || 0) };
        }
      }
    }
  } catch { /* ignore */ }
  return out;
}

function available({ registryFile, root }) {
  const reg = readRegistryRaw(registryFile);
  if (!reg || reg.error) return { refused: (reg && reg.error) || ('registry missing or unreadable: ' + registryFile) };
  const raw = reg.data || {};
  const enginesById = {};
  for (const e of Array.isArray(raw.engines) ? raw.engines : []) {
    if (e && e.id) enginesById[e.id] = e;
  }
  const apiProviders = raw.api_providers && typeof raw.api_providers === 'object' ? raw.api_providers : {};
  const envPresence = readEnvPresence(root);
  const goRates = readGoCostRates(root);

  const items = [];
  for (const row of Array.isArray(raw.models) ? raw.models : []) {
    if (!row || !row.address) continue;
    const eng = enginesById[row.engine] || {};
    const engineStatus = eng.status || 'unknown';
    const transport = row.transport || (row.engine === 'dsh' ? 'native' : (String(row.address).startsWith('qwen-subscription/') ? 'cli' : (apiProviders[row.engine] ? 'bridge' : 'harness')));
    const api = apiProviders[row.engine] || null;
    const envKey = api ? api.env_key : null;
    const envReady = envKey ? Boolean(envPresence[envKey]) : null;
    const bare = String(row.address).includes('/') ? String(row.address).slice(String(row.address).lastIndexOf('/') + 1) : String(row.address);
    const rates = (row.rates && typeof row.rates === 'object') ? row.rates : (goRates[bare] || null);
    const ready = row.status === 'available' && engineStatus === 'active' && (transport !== 'bridge' || envReady === true);
    items.push({
      address: row.address,
      engine: row.engine,
      engine_status: engineStatus,
      plan: row.plan || 'unknown',
      transport,
      kind: row.kind || 'unknown',
      tier: row.tier || 'unknown',
      strengths: row.strengths || 'unknown',
      price_class: row.price_class || 'unknown',
      rates,
      levels: row.levels || 'unknown',
      limits: row.limits || '',
      description: row.description || '',
      status: row.status || 'unknown',
      candidate: row.candidate === true,
      env_key: envKey,
      env_ready: envReady,
      ready,
    });
  }
  return {
    updated: raw.registry && raw.registry.updated ? raw.registry.updated : null,
    api_providers: Object.values(apiProviders).map((p) => ({
      id: p.id,
      title: p.title || p.id,
      hostname: p.hostname,
      env_key: p.env_key,
      env_ready: Boolean(envPresence[p.env_key]),
      default_model: p.default_model || null,
    })),
    task_profiles: Array.isArray(raw.task_profiles) ? raw.task_profiles : [],
    models: items,
  };
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--self-test')) selfTest();
  const a = { catalog: false, check: false, refresh: false, syncView: false, available: false, json: false, engine: null, registry: null, source: null, view: null, date: null, root: process.cwd() };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--catalog') a.catalog = true;
    else if (v === '--check') a.check = true;
    else if (v === '--refresh') a.refresh = true;
    else if (v === '--sync-view') a.syncView = true;
    else if (v === '--available') a.available = true;
    else if (v === '--json') a.json = true;
    else if (v === '--engine') a.engine = argv[++i];
    else if (v === '--registry') a.registry = argv[++i];
    else if (v === '--source') a.source = argv[++i];
    else if (v === '--view') a.view = argv[++i];
    else if (v === '--date') a.date = argv[++i];
    else if (v === '--root') a.root = path.resolve(argv[++i]);
    else { console.error('unknown argument: ' + v); process.exit(1); }
  }
  const modes = [a.catalog, a.check, a.refresh, a.syncView, a.available].filter(Boolean).length;
  if (modes > 1) { console.error('--catalog, --check, --refresh, --sync-view and --available are exclusive'); process.exit(1); }
  if (a.date && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) { console.error('--date must be YYYY-MM-DD'); process.exit(1); }
  const registryFile = a.registry || path.join(a.root, 'project', 'config', 'models.json');
  const sourceDir = a.source ? path.resolve(a.source) : null;
  if (a.catalog) {
    const r = catalog(a.engine, a.root, registryFile);
    if (r.problem) { console.error(r.problem); process.exit(2); }
    console.log(r.lines.join('\n'));
    for (const f of r.findings) console.log(f.text);
    process.exit(r.findings.length ? 1 : 0);
  }
  if (a.check) {
    const viewFile = a.view ? path.resolve(a.view)
      : (a.registry ? null : path.join(a.root, 'project', 'config', 'MODELS.md'));
    const r = check({ registryFile, sourceDir, root: a.root, viewFile });
    if (r.refused) { console.error('refused: ' + r.refused); process.exit(2); }
    for (const line of r.lines) console.log(line);
    for (const f of r.findings) console.log(f.text);
    process.exit(r.findings.length ? 1 : 0);
  }
  if (a.refresh) {
    const date = a.date || new Date().toISOString().slice(0, 10);
    const r = refresh({ registryFile, sourceDir, root: a.root, date });
    if (r.refused) { console.error('refused: ' + r.refused); process.exit(2); }
    for (const line of r.lines) console.log(line);
    for (const f of r.findings) console.log(f.text);
    process.exit(r.findings.length ? 1 : 0);
  }
  if (a.syncView) {
    const r = syncView({ registryFile, viewFile: a.view ? path.resolve(a.view) : null, root: a.root });
    if (r.refused) { console.error('refused: ' + r.refused); process.exit(2); }
    for (const line of r.lines) console.log(line);
    process.exit(0);
  }
  if (a.available) {
    const r = available({ registryFile, root: a.root });
    if (r.refused) { console.error('refused: ' + r.refused); process.exit(2); }
    if (a.json) {
      console.log(JSON.stringify(r, null, 2));
      process.exit(0);
    }
    for (const m of r.models) {
      const rateStr = m.rates ? `$${m.rates.input}/$${m.rates.output} per 1M` : m.price_class;
      console.log(`${m.ready ? 'READY' : 'OFF  '} | ${m.address} | ${m.engine} (${m.transport}) | ${m.tier}/${m.kind} | ${rateStr} | ${m.strengths}`);
    }
    process.exit(0);
  }
  console.error('usage: model-catalog.cjs --catalog [--engine <id>] [--registry <file>]'
    + ' | --available [--json] [--registry <file>]'
    + ' | --check [--registry <file>] [--source <dir>] [--view <file>]'
    + ' | --refresh [--registry <file>] [--source <dir>] [--date YYYY-MM-DD]'
    + ' | --sync-view [--registry <file>] [--view <file>] | --self-test');
  process.exit(1);
}

if (require.main === module) main();
module.exports = { check, catalog, refresh, syncView, available, readRegistry, readSource, ADAPTERS };

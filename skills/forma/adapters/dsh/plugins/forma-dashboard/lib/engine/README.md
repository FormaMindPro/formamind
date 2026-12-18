# @formamindpro/dsh-forma

Forma protocol layer for DeepSeek Harness (DSH). A native Host bundle that
replaces the host hooks DSH does not provide: project rules, the session-start
gate and update notice, the RAM-disk line, the dashboard raise, the delete and
write guard, card checks, extension sync, graph rebuilds, tool-usage accounting
and the boundaries of a `Run` child.

> This engine now lives inside the single installed package
> `@formamindpro/dsh-forma-mind`, at `lib/engine/`; the paths below are relative
> to this directory. The old `@formamindpro/dsh-forma` package is a re-export
> shim only and has no `dsh.bundle` section.

The bundle contains no DSH-side changes and no npm dependencies: only Node.js
built-in modules. It works in any project that has a Forma protocol root
(`.forma/` directory or `AGENTS.md` file); outside such a project every feature
quietly disables itself.

## What it does

| Area | Behavior |
| --- | --- |
| Project rules | A durable system-prompt context (`forma-rules`) is registered per agent. Its text is re-read from the files listed in `rulesFiles` (mtime/size cache), labeled `Instructions from: <path>`, and truncated to `maxRulesBytes`. Missing files are skipped without error. Interpolation is disabled, so literal double braces in rule files are safe. |
| Session-start gate | On agent start/resume/clear/compact of the main session, the project scripts from `gateArgs` and `backlogArgs` are executed once (each with `gateTimeoutMs`) and their `hookSpecificOutput.additionalContext` is joined with the Intent role files from `intentFiles` (frontmatter stripped). The result is delivered once as a durable, non-waking `agent.inject()` message with the `[forma-engine session start]` header, truncated to `maxStartBytes` (the role pair is about 31 KB, so the default 40 KB fits it whole). Subagent sessions never receive it. |
| Guard | A synchronous `ctx.tools.guard()` policy blocks destructive shell commands (`rm`, `rmdir`, `del`, `rd`, `Remove-Item`, `ri`, `mv`, `find -delete`, `git clean` with force/directory flags, `git reset --hard`, recursive wildcard deletes) that target protected roots, and blocks `write`/`edit` of the root law files (`AGENTS.md`, `CLAUDE.md`, `GOAL.md`). `PROJECT.md` and the engine §8 file are writable by the normal route; the engine zone maintains them with ordinary file tools. Protected roots and files come from `.forma/rules/protected-paths.json` merged with portable defaults. |
| Dashboard raise | On the same main-session start the dashboard is brought up exactly once per session: the script from `dashboardArgs` is spawned **detached** and unreferenced, so the process that raises it (and the session that owns it) can exit while the dashboard keeps running. In this project that script is `.forma/dashboard/ensure-running.js`, which spawns the `watch.js` supervisor; a second `agent/created` for the same session, a resumed session and every child session are skipped. A raise that fails leaves one `[forma-engine dashboard]` line in `dashboardLogFile` and nothing else: the session start never waits for it, never asks and never fails because of it. |
| Unlock | When the human writes the configured unlock phrase in the session, exactly one next dangerous operation is allowed; the following one is blocked again. The unlock is not a standing state and is single-use. |
| Usage ledger | Every assistant message that reports token usage appends one JSONL row to `ledgerFile` below the project root. Rows are de-duplicated by session/turn/step. Messages without usage are ignored; all ledger errors are swallowed. |
| Update notice | On main-session start the project check from `noticeCore` is asked whether a newer version is installed. A line carrying a version or commit id is put into the same start message before the gates and outside `maxStartBytes`; a silent check, a failed check or a repeated day adds nothing. |
| RAM-disk line | On main-session start exactly one line reports the RAM disk: mounted, provisioned or degraded to the platform temp directory. The project's setup script runs once, only when the disk is absent. |
| Card check | After a write or edit under `.devtool/features/`, `cardCheckArgs` runs `check-board` on that card. A red report becomes one injected line; a green card is silent; the write itself is never delayed or refused. |
| Extensions sync | After a write or edit of `project/extensions/**` the extension is copied into the engine zones. A hand-edited copy is never overwritten, and one failure leaves a state-log line. |
| Graph rebuild | A tool call schedules `graphsArgs` (`auto-graphs.cjs touch`) after `graphsDebounceMs` of quiet. Missing scripts and spawn failures are logged once per root. |
| Run boundaries | A `Run` child may not write the law, the goal, a card other than its own or a `done` board status; a denial names the address. `Intent` and `Kit` are not judged, and an unnamed helper inherits its parent's boundary. |
| Name reminder | Every step of the main session carries the role-name reminder; subagent sessions never receive it. |
| Tool usage | Every tool call appends one JSONL row to the dashboard's `tool-usage.log`; the guard never delays or blocks the call. |

All features are fail-quiet: a missing project root, missing file, absent
service or a failing project script only disables that feature for that
session. Nothing is thrown into the session loop.

## Layout

```
package.json          package manifest and the dsh.bundle.patch pointer
cordis.patch.yml      profile patch row inserted on install
index.js              plugin exports: name, inject, Config, apply
lib/config.mjs        defaults, normalization, Standard Schema config surface
lib/root.mjs          session helpers and project-root discovery with caches
lib/rules.mjs         project rules prompt context
lib/start.mjs         session-start gate and Intent delivery
lib/dashboard.mjs     detached dashboard raise and its failure log
lib/protect.mjs       protected-path and destructive-command inspection
lib/guard.mjs         synchronous tool guard and one-shot unlock state
lib/ledger.mjs        JSONL usage ledger
lib/notice.mjs        session-start update notice
lib/ramdisk-line.mjs  one-line RAM-disk state on session start
lib/names.mjs         role-name reminder per main-session step
lib/card-check.mjs    post-write board check and its one-line warning
lib/ext-sync.mjs      project/extensions sync into the engine zones
lib/graphs.mjs        debounced graph rebuild after tool calls
lib/run-bounds.mjs    write boundaries of a Run child
lib/tool-usage.mjs    per-call tool-usage log
selftest.mjs          dependency-free self-test against a temporary sandbox
```

## Requirements

- DeepSeek Harness `>=0.2.2-rc.5 <0.3.0` (declared in `engines.dsh`; the
  prerelease bound is intentional because the bundle uses the DSH
  `agent/created`, `session/event` and `ctx.tools.guard()` APIs).
- Windows (declared in `os`), because the Forma protocol project scripts are
  Windows-first.
- No `npm install` is needed and no dependencies may be added: the bundle must
  stay importable from inside the DSH installation.

## Installation

Installing into a profile is an administrative action, done by the Forma
install wave, not by this package itself:

```
plugin_manager install_bundle target=<absolute path to this bundle directory>
```

The bundle manifest points DSH at `cordis.patch.yml`; installing inserts one
profile patch row:

```
- id: forma-engine
  name: '@formamindpro/dsh-forma'
  config: { ... }        # see the configuration table below
```

The package is currently `private: true` (a local bundle, not a registry
release). After an upgrade of the bundle, reinstall it and start a new session
so the new code is loaded.

## Configuration

Every value can be overridden by the `config` of the patch row (the
`cordis.patch.yml` shipped here contains the defaults for a Forma project).
Invalid values fall back to the default and never fail plugin loading.

| Key | Default | Meaning |
| --- | --- | --- |
| `rulesFiles` | `['.dsh/rules/dsh-8.md', 'project/config/RULES.md']` | Rule files, relative to the project root; missing ones are skipped. |
| `gates` | `true` | Run the session-start gate and backlog scripts. |
| `guard` | `true` | Enable the destructive-command and protected-write guard. |
| `intent` | `true` | Deliver the Intent role files on session start. |
| `ledger` | `true` | Append token usage to the JSONL ledger. |
| `dashboard` | `true` | Raise the project dashboard on the start of a main session. A project without the script below is not disturbed. |
| `dashboardArgs` | `['.forma/dashboard/ensure-running.js']` | Command that raises the dashboard (script path first); spawned detached, so it outlives the session. |
| `dashboardLogFile` | `'.dsh/.state/dashboard.log'` | One line per failed raise, relative to the project root. Successes are not logged: the raise is silent. |
| `ledgerFile` | `'.dsh/.ledger/calls.jsonl'` | Ledger file, relative to the project root. |
| `unlockPhrase` | `"Отключи сенсорику"` | The human phrase that lifts the guard for exactly one operation. Store it as a YAML string; the phrase is never interpreted as code. |
| `intentFiles` | `['.dsh/agents/intent.md', '.dsh/agents/on-demand/intent-session-start.md']` | Intent role files; missing ones are skipped. |
| `gateArgs` | `['.forma/i18n/cli.cjs', 'gate', '--json']` | Command run for the start gate (script path first). |
| `backlogArgs` | `['.forma/i18n/cli.cjs', 'backlog', '--json']` | Command run for the backlog digest. |
| `gateTimeoutMs` | `10000` | Hard timeout for each project script; 1000-60000. |
| `maxRulesBytes` | `32768` | Byte budget for the rules context; 1024-262144. |
| `maxStartBytes` | `40960` | Byte budget for the gate/backlog and Intent part of the session-start injection; the update notice is outside it. 512-262144. |
| `rulesOrder` | `100` | Prompt context order; kept below first-party DSH sections. |
| `notice` | `true` | Ask the project update check on main-session start. |
| `noticeCore` | `'.claude/hooks/check-repo-update.sh'` | Check script, relative to the project root. |
| `noticeManifest` | `'.forma/install-manifest.json'` | Installed-version manifest read by the check wrapper. |
| `noticeStateFile` | `'.claude/hooks/.repo-check-state'` | Daily stamp file: one notice per root per day. |
| `noticeRunner` | `''` | Runner for the check; empty follows the project core. |
| `noticeShell` | `''` | Shell used by the core when it is not a Node script; empty follows the project default. |
| `noticeTimeoutMs` | `5000` | Hard timeout of the update check; 200-15000. |
| `noticeMaxChars` | `240` | Width of the one notice line; 40-1000. |
| `ramdisk` | `true` | Report the RAM-disk state on main-session start. |
| `ramdiskPath` | `'R:\forma-tmp'` | The RAM disk used by builds and tests. |
| `ramdiskFallback` | `''` | Fallback directory when the disk is absent; empty means the platform temp directory. |
| `ramdiskSetupCommand` | `'powershell.exe'` | Provision command, run once only when the disk is absent. |
| `ramdiskSetupArgs` | vdisk setup script | Arguments of the provision command. |
| `ramdiskTimeoutMs` | `20000` | Hard timeout of the provision; 200-120000. |
| `cardCheck` | `true` | Check a card after a write or edit under `.devtool/features/`. |
| `cardCheckArgs` | `['.forma/board/check-board.cjs']` | Board check command; the card id is appended. |
| `cardCheckTimeoutMs` | `20000` | Hard timeout of one board check; 1000-120000. |
| `cardCheckMaxChars` | `400` | Width of the red-card warning line; 40-2000. |
| `cardCheckLogFile` | `'.dsh/.state/card-check.log'` | Failure log; `null` disables it. |
| `graphs` | `true` | Rebuild the graphs after tool activity. |
| `graphsArgs` | `['.claude/scripts/auto-graphs.cjs', 'touch']` | Rebuild command, script first. |
| `graphsLogFile` | `'.dsh/.state/graphs.log'` | Missing-script and spawn-failure log. |
| `graphsDebounceMs` | `5000` | Quiet window before one rebuild; 0-600000. |
| `extensionsSync` | `true` | Copy `project/extensions/**` into the engine zones after a write. |
| `names` | `true` | Remind the main session of role names on every step. |
| `toolUsage` | `true` | Append one tool-usage row per tool call. |
| `runBounds` | `true` | Hold a `Run` child to the write boundaries of §2. |

Commands are executed with the Node.js runtime embedded in DSH (the Electron
executable in `ELECTRON_RUN_AS_NODE` mode), with the project root as the
working directory, a closed stdin, `windowsHide` and a hard timeout. A non-zero
exit code or empty output simply means "nothing to deliver".

## Ledger format

One JSON object per line, appended below the project root (default
`.dsh/.ledger/calls.jsonl`):

```json
{"time":"<UTC ISO-8601>","id":"dsh-a1b2c3d4-2-1","session":"a1b2c3d4-e5f6-7890-abcd-ef1234567890","turn":2,"step":1,"provider":"deepseek","model":"deepseek-v4","usage":{"inputTokens":1024,"outputTokens":128,"cacheReadTokens":2048,"cacheWriteTokens":64}}
```

Fields:

- `time` - ISO-8601 timestamp of the assistant message event;
- `id` - the Forma call key: `dsh-<8 alphanumeric characters of the session id>-<turn>-<step>`.
  It uses only `[A-Za-z0-9-]`, starts with a letter and is at least 10 characters
  long, without spaces, colons or dots: the canonical spend-line parser accepts
  it as an external call id (`[A-Za-z][\w-]{9,}` when backticked), so the
  adapter can put it into a `History` spend line as-is;
- `session` - session id;
- `turn`, `step` - integers from the assistant message event, or `null`;
- `provider`, `model` - resolved route of the request, or `null` when the
  engine did not report one;
- `usage` - only the numeric token counters the event actually reported
  (`inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, and
  optionally `totalTokens`, `reasoningTokens`).

The reader side treats the file as append-only facts; the ledger never
rewrites rows, never estimates and never writes a row without reported usage.

## Guard details

- Only shell-command tools (`pwsh`, `bash`, `powershell`, `shell`, `terminal`,
  `exec`-like names) and `write`/`edit` are inspected. Other tools are left to
  DSH.
- Deletion and move commands are blocked only when they touch a protected path.
  Writes into `.dsh/rules`, `.dsh/scripts`, `.dsh/forma-engine`, `.dsh/agents` and
  other non-protected files remain allowed - the guard protects protocol files and
  destructive operations, not ordinary work. The write guard covers the root law
  only: `AGENTS.md`, `CLAUDE.md`, `GOAL.md` (prohibition 8). `PROJECT.md` is the
  project's summary and configuration document - node defaults and routes are
  edited there by the normal route, as in every other engine zone.
- The deny reason is model-facing text: it names the rule and the unlock
  procedure, so the model can relay it to the human.
- The unlock state lives in plugin memory and is keyed by session id. It does
  not survive a DSH restart and it is not shared with child (subagent)
  sessions: a dangerous operation performed inside a subagent stays blocked.
- There is no "ask the user" branch: when a call cannot be decided as safe, it
  is denied (fail-closed).

## Verification

From the bundle directory:

```
node --check index.js
node --check selftest.mjs
node selftest.mjs
```

`selftest.mjs` runs the plugin against a fake Cordis context and a temporary
project sandbox in the OS temp directory: both rule files, gate and Intent
delivery, one-shot unlock, protected writes, dangerous commands, ledger rows
and de-duplication, root detection and the "no project files" fallback. It
never writes to the real project `.dsh/.ledger` and exits 0 on success, 1 on a
failed check.

After installing into a profile, verify in a live session:

1. The system prompt contains a runtime-context snapshot with
   `Instructions from: .dsh/rules/dsh-8.md` and the project `RULES.md`.
2. The first main-session request contains a durable user message starting
   with `[forma-engine session start]`, carrying the gate/backlog text and the
   Intent role body (no YAML frontmatter).
3. `Remove-Item -Recurse .dsh` (or `git clean -xfd`) is rejected with a
   `Forma guard: ...` reason; after the human writes the unlock phrase one such
   operation passes and the next is denied again.
4. `write`/`edit` of `AGENTS.md` is denied while a write to `PROJECT.md` and to
   `.dsh/rules/dsh-8.md` passes - the root law is the only write-protected file.
5. After an assistant turn, `.dsh/.ledger/calls.jsonl` gains one row per
   usage-reporting assistant message, with matching `turn`/`step`.
6. Subagent sessions get the rules context but no session-start injection, and
   a project without `.forma`/`AGENTS.md is not disturbed.
7. A new main session raises the dashboard by itself: `.forma/dashboard/.cache/server.json`
   is younger than the session start and answers HTTP 200 without any manual
   command; after the session (and its whole process tree) exits, `watch.js` is
   still alive and holds the port. Child sessions do not raise it, and a broken
   raise leaves a single line in `.dsh/.state/dashboard.log`.

## Known limitations

- This bundle exists because DSH has no file-based hooks and no zone-level MCP
  configuration: such host hook reactions do not exist, MCP connections live in
  the host profile, and the bundle itself only uses in-process session events.
  The replacements are a durable prompt context, `agent.inject()` and
  `ctx.tools.guard()`; provider/hook names differ from Claude-style hooks on
  purpose.
- Rule and start texts are snapshots: they refresh when the files change (the
  rules context at the next assembly) and are re-delivered after compaction,
  but an already delivered message is not rewritten in place.
- The guard inspects the command line textually; obfuscated commands
  (`python -c`, encoded PowerShell, custom MCP tools) are outside its scope.
  It is a safety net for the common destructive operations, not a sandbox.
- The dashboard raise is a spawn, not a health check: the bundle starts the
  project's own raiser and only reports the child's failure, so whether the port
  answered is the raiser's business. That raiser is idempotent and writes its own
  state under `.forma/dashboard/.cache/`.
- Windows only; the bundle is not released to the public registry yet.

<p align="center"><img alt="Forma — logo" src="assets/logo.svg" width="48" height="48"></p>

<h1 align="center">Forma Mind — project protocol for humans and AI agents</h1>

<p align="center"><b>One chat for you. A disciplined team of 10 AI roles behind it — scaling from a single edit to 1,000 parallel agents with clean context and verified results.</b></p>

<p align="center"><b>English</b> · <a href="README.ru.md">Русский</a></p>

<p align="center">
<img alt="Version" src="https://img.shields.io/github/v/release/FormaMindPro/formamind?sort=semver&label=version&color=blue">
<a href="https://www.npmjs.com/package/formamind"><img alt="npm" src="https://img.shields.io/npm/v/formamind?color=cb3837&label=npm"></a>
<img alt="License MIT" src="https://img.shields.io/badge/license-MIT-green">
<img alt="Claude Code: ready" src="https://img.shields.io/badge/Claude%20Code-ready-brightgreen">
<img alt="Gemini: ready" src="https://img.shields.io/badge/Gemini-ready-brightgreen">
<img alt="ZCode: ready" src="https://img.shields.io/badge/ZCode-ready-brightgreen">
<img alt="DeepSeek Harness: ready" src="https://img.shields.io/badge/DeepSeek%20Harness-ready-brightgreen">
</p>

<p align="center"><b><a href="https://formamind.tech/">formamind.tech</a></b> · <a href="https://formamind.pro/">Russian: formamind.pro</a> · <a href="https://github.com/FormaMindPro/formamind">FormaMindPro/formamind</a></p>

[![Forma Mind — Mighty Ten: 5 Control Nodes + 5 Helpers](assets/hero-how-it-works.webp)](https://formamind.tech/)

## What Forma Mind is

Forma Mind is a lightweight, flexible project management protocol built around one simple truth: **an AI agent cannot reliably check its own work**. In a long chat, context fills up with old mistakes, focus drifts, and "looks done" quietly replaces real verification.

Forma solves this **by design — in its structure**, not by piling on heavy rules:

- **One conversation for you, any scale underneath.** You always talk to one agent in one chat (`Intent`). Whether you need a quick answer, a two-file fix, or 1,000 agents building a product in parallel, your experience stays just as simple.
- **Clean sessions and clean context.** Every executor starts fresh with only the exact task and tools it needs — zero noise from past failures. Dormant roles stay asleep until triggered.
- **Built-in verification.** Criteria are written before work starts, the doer never approves its own result, and a dedicated auditor checks that finished tasks actually achieved your real goal.
- **Works with your tools.** Ready for **Claude Code**, **Gemini**, **ZCode**, and **DeepSeek Harness**, with a live Kanban board in VS Code / Antigravity and a local dashboard.

---

## One chat — any scale

You never pay framework overhead when you don't need it. Forma automatically matches the process to the size of your request:

| Level | When you use it | What happens |
|---|---|---|
| **Level 0 · Question or discussion** | Q&A, code review, brainstorming | Answered straight in chat — **0 cards, 0 scripts**. |
| **Level 1 · Micro-edit** | Up to 3 small edits in up to 3 files | Logged in one line, applied immediately, diff shown. |
| **Level 2 · Single task** | One clear deliverable | You confirm the goal & criterion → a matched executor builds it in a clean session → checked & accepted. |
| **Level 3 · Multi-wave project** | Big features, refactors, full products | Sliced into parallel waves → executed by clean isolated agents → verified & closed as a cycle. |

---

## The Team of 10: 5 Control Nodes + 5 Helpers

Instead of one overloaded prompt trying to do everything at once, Forma separates work across **10 focused participants** — **5 control nodes** that make decisions and **5 lightweight helpers** that handle narrow mechanics in the background. Every participant does one job and wakes **only when needed**.

![Forma Mind Topology — 5 Control Nodes + 5 Helpers with all 10 roles and Decision Compass](assets/topology.webp)

### 5 Control Nodes (the core cycle)

| Node | Role | What it solves for you |
|---|---|---|
| **`Intent`** | Your single point of contact | Holds your goal clearly, talks with you in plain language, handles quick edits, and checks results before showing them. |
| **`Spec`** | Architect & slicer | Turns large goals into clean, independent cards with clear readiness criteria — so nothing is missed or half-defined. |
| **`Kit`** | Role builder *(wakes only on miss)* | Builds or upgrades specialized executor roles when no existing role fits, so executors start fully equipped. |
| **`Run`** | Isolated executor | Does the actual work in a clean session with zero past-failure baggage, and reports only verified facts. |
| **`Core`** | Independent auditor | Steps back at the end of a cycle to verify root causes and confirm that completed cards actually reached your goal. |

### 5 Helpers (silent specialists that keep the system clean)

| Helper | Role | What it keeps out of your way |
|---|---|---|
| **`Plumb`** | Role matcher | Picks the best existing role from the catalog so tasks go straight to `Run` without repeating setup. |
| **`Broker`** | Model & cost router | Manages model presets and routing economics so simple tasks don't burn expensive models. |
| **`Archivist`** | Living documentation | Keeps project docs updated from completed work automatically. |
| **`Describer`** | Asset & resource indexer | Organizes files, mockups, and visual references so agents find inputs immediately. |
| **`Executor`** | Hygiene & packaging | Runs zero-token test suites, keeps the repository clean, and packages reusable templates. |

---

## Why many files don't mean a heavy system

At first glance, seeing 10 roles, scripts, and folders might look heavy — as if agents are weighed down by extra rules. In practice, it is the exact opposite: **an agent works best when it feels light and unburdened**.

- **Rules exist to coordinate, not to weigh down.** Everything in the repo is organized to coordinate **10 distinct functional nodes** that every real project and undertaking needs anyway — together, they form the **living business model of any project** (goals, architecture, roles, execution, resources, documentation, economics, hygiene, and quality balance).
- **Nothing extra is loaded into context.** Each role wakes only when its trigger fires and reads only its own narrow piece — so no single agent ever carries the whole system in its head.

## Why this structure works in practice

1. **Clarity is built into the architecture.** Every task has a clear deliverable, a readiness criterion written before execution, and an explicit owner — no vague prompts, no silent guesswork.
2. **Scales from 1 task to 1,000 agents without chaos.** Because state lives on disk (cards, config, journal) and every `Run` executes in isolation, you can run tasks one by one or in massive parallel waves while still managing everything from a single chat.
3. **Faster and cheaper over time.** Once `Kit` builds a strong role, `Plumb` routes future tasks straight to `Run`. Spend is tracked by fact, never guessed.
4. **Honest error recovery.** If something fails, Forma never loops blindly: minor slips get one clear correction, role gaps go back to `Kit`, broken slicing goes to `Spec`, and a repeated diagnosis stops immediately and asks you.
5. **Hooks hold the rules, agents do the thinking.** Structural guardrails (clean context, delete protection, credential isolation, thresholds) are enforced automatically by scripts and hooks — leaving agents free to focus on your product.

---

## Visual control: Kanban board & local dashboard

Every task is a plain Markdown card in `.devtool/features/` rendered as a live board in **VS Code** or **Antigravity** via [Kanban Markdown](https://marketplace.visualstudio.com/items?itemName=LachyFS.kanban-markdown). A read-only local dashboard (`http://localhost:5050/`) starts automatically with your session to show progress, active nodes, and factual token spend.

![Kanban Markdown board in VS Code](assets/kanban-board-top.webp)

---

## Quick start & installation

**You need:** VS Code or Antigravity with [Kanban Markdown](https://marketplace.visualstudio.com/items?itemName=LachyFS.kanban-markdown), Node 18+, Git (`bash` via Git for Windows on Windows), and at least one supported engine (**Claude Code**, **Gemini**, **ZCode**, or **DeepSeek Harness**).

Run in your project folder — the wizard asks four short questions (engines, project template, Kanban board, document language):

```bash
npx formamind@latest init
```

### Install flags (all flags combine)

| Goal | Command |
|---|---|
| Core only (Claude Code) | `npx formamind@latest init` |
| Claude + Gemini | `npx formamind@latest init --engines "claude,gemini"` |
| Claude + ZCode | `npx formamind@latest init --engines "claude,zcode"` |
| Claude + DeepSeek Harness | `npx formamind@latest init --engines "claude,dsh"` |
| All ready engines | `npx formamind@latest init --engines "claude,gemini,zcode,dsh"` |
| With built-in `formastack` template | `npx formamind@latest init --template formastack` |
| Russian / English documents | `npx formamind@latest init --lang ru` / `--lang en` |
| Without Kanban board extension | `npx formamind@latest init --board skip` |
| In another folder | `npx formamind@latest init --dir <path>` |
| Adopt existing root files into `project/source/` | `npx formamind@latest init --adopt` |
| Set auto-compaction window | `npx formamind@latest init --compact 250000` (`--compact off` for default) |
| Non-interactive (CI) | `npx formamind@latest init --yes` |
| Pinned version | `npx formamind@0.1.3 init --yes` |

Combined non-interactive example:

```bash
npx formamind@latest init --engines "claude,gemini,zcode,dsh" --lang en --template none --board auto --yes --dir <path>
```

### Other installation methods

- **Offline tarball (GitHub Releases):** download `formamind-<version>.tgz` and `SHA256SUMS`, verify checksum, then:
  ```bash
  npm install -g ./formamind-<version>.tgz
  forma init
  ```
- **Git clone:**
  ```bash
  git clone https://github.com/FormaMindPro/formamind.git protocol
  ```
  Then in Claude Code: `"read protocol/skills/forma/SKILL.md and install Forma protocol from it"`.
- **Claude Code plugin:**
  ```bash
  claude plugin marketplace add FormaMindPro/formamind
  claude plugin install forma@forma
  ```
  Then run `/forma` in your project.
- **DeepSeek Harness host bundle:** after installing with `dsh`, register the bundle once in your DSH profile:
  ```bash
  plugin_manager install_bundle <root>/.dsh/plugins/forma-dashboard
  ```

## Updates, verification & uninstall

Updates never touch `project/`, `.devtool/`, `.forma/living/`, or `.env`, and automatically rebuild role mirrors and clean stale ones.

| Action | Command |
|---|---|
| Standard update (all engines from `.forma/install-manifest.json`) | `npx formamind@latest init --yes` |
| Update specific engines explicitly | `npx formamind@latest init --engines "claude,gemini,zcode,dsh" --yes` |
| Update all recorded components in one run | `npx formamind@latest init --all` |
| Deliberate rollback to an older version | `npx formamind@0.1.3 init --allow-downgrade` |
| Update Claude Code plugin | `claude plugin marketplace update forma` then `claude plugin update forma@forma` |
| Update from git clone | `git -C protocol pull`, then say `"Update Forma"` (or `/forma`) |
| Sync only project extensions (`project/extensions/`) | `npx formamind@latest extensions` (audit only: `--check`) |
| Check version & verify installation | `npx formamind@latest --version` · `node .forma/verify/verify-install.cjs` |
| Start local dashboard manually | `node .forma/dashboard/ensure-running.js` |
| Uninstall (dry run → actual removal) | `npx formamind@latest uninstall` → `npx formamind@latest uninstall --yes` |

---

## Links & license

- **Website & community:** [formamind.tech](https://formamind.tech/) (EN) · [formamind.pro](https://formamind.pro/) (RU)
- **Law & full manual:** [skills/forma/core/AGENTS.md](skills/forma/core/AGENTS.md) · [English manual](skills/forma/core/manual/en/README.md) · [Russian manual](skills/forma/core/manual/ru/README.md)
- **Detailed reference archive:** [en](skills/forma/core/manual/en/archive/README-full.md) · [ru](skills/forma/core/manual/ru/archive/README-full.md)
- **Contributing:** protocol commits are English only (`npm test`, `npm run lint`, `npm run check:release`).
- **License:** [MIT](LICENSE)

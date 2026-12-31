# Engine Functions and Architecture

Reference guide to key functional subsystems and hardware execution mechanisms of the Forma protocol. Describes internal architecture, machine resource physics, and rationale behind engineering decisions.

---

## 1. Virtual Disk Subsystem (RAM Disk)

For disk-intensive operations (test suite runs, artifact generation, isolated template initialization via `forma init`, script drafts), the protocol leverages an adaptive RAM disk in system memory.

### Purpose and Isolation

Test execution generates tens and hundreds of thousands of small temporary files. Moving the temporary base to RAM accomplishes three objectives:
1. **Execution speed:** eliminates physical storage controller latency and synchronous cache flushes.
2. **Zero storage wear (TBW):** physical SSD endurance is preserved, avoiding NAND Flash wear on transient data.
3. **Project isolation (`PROJECT_SLUG`):** each project receives its own dedicated subdirectory derived from the repository root name. Multiple simultaneously open projects never share a common temporary directory.

Temporary base resolution order:
`FORMA_TEST_TMP` → auto-detection (`R:\forma-tmp` on Windows, `/dev/shm/forma-tmp` on Linux) → graceful fallback (`os.tmpdir()`). Blind trust in paths is prohibited: even explicitly configured variables are verified for write access.

### Interaction with CPU

RAM disk operations actively and directly engage the central processing unit, substantially improving overall execution efficiency:

1. **Direct CPU kernel instruction execution:**
   A RAM disk has no dedicated hardware storage controller (unlike SSD controller ASICs). Storage I/O requests are intercepted by the kernel driver (`OSFDisk.sys` / `imdisk.sys`) and translated into direct memory copy calls (`RtlCopyMemory`, assembly instructions `rep movsb`, AVX vector registers). The CPU itself transfers the data via the integrated memory controller (IMC).
2. **Elimination of CPU I/O Wait:**
   With standard storage, the CPU issues an I/O command to the SSD controller and enters an idle wait state (*I/O wait*) pending PCIe bus interrupts. Across thousands of small files, significant CPU cycles are lost to context switching. On a RAM disk, access latency is measured in nanoseconds — threads never block on I/O, allowing CPU cores to operate at 100% useful computational throughput.
3. **Contention-free parallelism:**
   The protocol test runner dispatches workloads across 16 parallel worker threads (`test-concurrency`). On physical drives, threads contend for storage controller queue depth. In a RAM disk, all CPU cores operate concurrently against DDR memory pages without disk-level lock contention.

### Comparative Performance Analysis

Hardware benchmark results on production hardware (RAM disk `R:` vs system NVMe SSD `C:` WD PC SN540 and workspace NVMe SSD `D:` ADATA LEGEND):

| Operation | RAM Disk (`R:`) | System SSD (`C:`) | Project SSD (`D:`) | RAM Disk Advantage |
| :--- | :--- | :--- | :--- | :--- |
| **Create 2,000 small files** | **0.199 s** (10,061 ops/s) | 1.493 s (1,339 ops/s) | 0.831 s (2,406 ops/s) | **4.2x – 7.5x faster** |
| **Random read 2,000 files** | **0.072 s** (27,766 ops/s) | 0.126 s (15,816 ops/s) | 0.107 s (18,777 ops/s) | **1.5x – 1.75x faster** |
| **Delete directory (2,000 files)** | **0.083 s** | 0.213 s | 0.171 s | **2.1x – 2.6x faster** |
| **Sequential write (100 MB)** | **1,568.8 MB/s** | 810.6 MB/s | 903.2 MB/s | **1.7x – 1.9x faster** |
| **Sequential read (100 MB)** | **1,743.7 MB/s** | 1,342.7 MB/s | 1,446.6 MB/s | **1.2x – 1.3x faster** |

The primary performance gain stems not from sequential megabyte streaming, but from filesystem metadata latency (MFT/inodes) and bulk small file generation, where the RAM disk outperforms high-speed NVMe SSDs by up to 7.5x.

### Fault Tolerance and Safety

1. **Graceful degradation:** if the virtual disk is unmounted or unreachable, the process does not terminate, falling back automatically to `os.tmpdir()` with a user notification.
2. **Clean boundary:** volatile memory hosts only ephemeral, regenerable data — repository trees, git history, and secrets are strictly excluded.
3. **Antivirus hygiene:** the RAM disk path should be placed in realtime scanning exclusion lists with periodic scheduled background scans.

### Interactive On-Demand Provisioning (vdisk-setup)

The `vdisk-setup` core skill activates on a Just-In-Time (JIT) basis whenever a node (`Run`, `Kit`, or `Intent` itself) faces disk-intensive operations:
- Test suite execution (`npm test`, `test-runner.cjs`).
- Assembly and refinement of web page mockups, HTML/CSS/JS generation, and build bundles.
- Batch script drafts and operations handling thousands of small files.

If the disk is unmounted, the agent neither fails nor degrades silently; instead, it presents an interactive decision request with clear benefit rationale:

```mermaid
flowchart TD
    Start["Disk-intensive task (Run / Kit / Intent)"] --> Check{"Disk mounted?<br/>(R:\\forma-tmp)"}
    Check -- "Yes" --> Exec["Execute on RAM disk<br/>(isolated subdirectory)"]
    Check -- "No" --> Prompt["Interactive prompt to human<br/>(rationale: 2x–8x speed + SSD protection)"]
    Prompt --> Decision{"Human decision"}
    Decision -- "Yes (mount)" --> Mount["setup-ramdisk.ps1<br/>(OSFMount / ImDisk + ACLs + Defender)"]
    Mount --> Exec
    Decision -- "No (skip)" --> Degrade["Graceful fallback to os.tmpdir()<br/>(physical storage)"]
    Degrade --> Work["Execution continues smoothly"]
```

## 2. Initial Project Onboarding Wizard (project-setup)

Initial setup of a fresh project in the Forma protocol is automated via the `project-setup` conversational core skill. It resolves the startup blocking gate (`AGENTS.md` §3 "STOP START"), populating required configuration in `project/config/PROJECT.md` without requiring manual file edits.

```mermaid
flowchart LR
    S1["1. RAM disk<br/>(vdisk-setup)"] --> S2["2. Thresholds<br/>(volume=25 per epic, attempts=3)"]
    S2 --> S3["3. Plumb<br/>(Epic 8 gateway in PROJECT.md)"]
    S3 --> S4["4. Localization<br/>(ru/en or translation)"]
    S4 --> S5["5. Gate cleared<br/>(proceed to brief)"]
```

### Five Steps of Initial Setup

1. **Virtual RAM Disk (`vdisk-setup`):** Checks `R:\forma-tmp` availability and offers to provision the disk, ensuring all subsequent tests and builds run in high-speed RAM from day one.
2. **Protocol Thresholds:** Sets canonical baseline values — 25 cards per cycle (`volume`, counted **per epic**, `guard-cycle-volume.cjs`) and at most 3 attempts per task (`attempts`). Token spend and elapsed time remain metrics and are never capped in advance.
3. **Plumb Decision Model (Epic 8 gateway):** The external executor is named in the project layer — `project/config/PROJECT.md` (`k:routes.plumb_model`) — and called via OpenRouter Decisions API; the built-in fallback is the engine zone's local `plumb` executor. Calibration thresholds live in `project/config/PROJECT.md`, the limit is 100 calls per cycle; `.env` secret availability is verified safely (prohibition 15).
4. **Localization (i18n):** Checks the project document language. If a non-bundled language is chosen (beyond built-in `ru` and `en`), creates `.forma/translation-pending.json` and launches scaffold translation.
5. **Start Gate Clearance:** Runs `check-ready.cjs`, confirms the removal of "STOP START", and hands off cleanly to the goal briefing interview (`grilling` / `forma-grill-with-ui`).

---

## 3. 10-Epic Board Engine (`stage:executor`, `boards.json`)

The operational engine executes the `contract_version: "2.0"` board contract defined in `.forma/board/boards.json` and enforced by `card-move.cjs`, `check-ready.cjs`, and deterministic guard hooks (`guard-route-transition.cjs`, `guard-run-boundaries.cjs`, `guard-kit-scope.cjs`, `guard-cycle-volume.cjs`, `kit-role-delta.cjs`).

### Universal Spine and Three Contour Classes

Every card follows the universal 7-stage spine (`intent -> spec -> kit -> run -> intent -> human -> core`), instantiated per epic as `stage:executor` steps:

| Contour class | Epics | Operational mechanics |
|---|---|---|
| **Production (2)** | Epic 9 `Intent` (`results`), Epic 7 `Run` (`channels`) | Epic 9 runs solo production, umbrella checklists, and human decisions (`human_required`). Epic 7 runs mass production with dual entry `spec:spec/intent` and conditional `kit:plumb/kit?` (skipped when `Plumb` matches); returns route role defects to Epic 8 `Plumb` -> Epic 3 `Kit` and slicing/budget defects to Epic 6 `Spec`. |
| **Short gateways (2)** | Epic 8 `Plumb` (`competencies`), Epic 3 `Kit` (`protocol`) | Fast internal gateways (`gateway_no_human`, no `intent`/`human`/`core`). Cards **never jump** between epics (`card_stays_in_epic`): Epic 8 runs role-fit evaluations and structured comparisons (`List mode`), while batch serial evaluation cards in Epic 8 are led by `Kit` (`spec:spec/kit -> kit:kit/plumb -> run:plumb`). Epic 3 *only creates and extends `Run` roles* (`spec:plumb -> kit:kit -> run:kit`) and must pass the constructive `role_quality_gate` before re-checking in `Plumb`. Protocol/infra edits route outside Epic 3 (hygiene/config -> Epic 10 `Executor`, protocol engineering/scripts/hooks -> Epic 7 `Run`, micro-edits -> Epic 9 `Intent`). |
| **Specialized workshops (6)** | Epic 6 `Spec` (`discussion`), Epic 1 `Broker` (`analytics`), Epic 5 `Core` (`balance`), Epic 4 `Describer` (`resources`), Epic 2 `Archivist` (`structure`), Epic 10 `Executor` (`template`) | Epic 6 holds standalone specification and goal/wave decomposition cards (`core_only`). Epic 1 configures models/presets (`human_required`). Epic 5 audits cycle balance using internal `core` slots (`spec:core -> kit:core -> run:core -> human:human -> core:core`, never `intent`). Epic 4 `Describer` (lightweight-model resource/asset description and indexing only) and Epic 2 `Archivist` run as short service contours under `Core` (`core_auto_human_on_alert`, `human` only on alert/exception). Epic 10 `Executor` maintains workspace hygiene and template export (`core_only`, no `intent`, no `human`). |

### Five Constructive Optimization Vectors

The engine tracks five structural KPIs (`boards.json` `vectors`) to shift repeatable overhead out of LLM reasoning and into deterministic zero-token checks:
1. `kit_to_plumb` (Epics 3, 8) — `plumb_hit_rate` -> 100%, `Kit` calls -> 0.
2. `spec_broker_efficiency` (Epics 6, 1, 7, 2) — lower `run_cost_per_closed_card` via model selection and role reuse.
3. `intent_describer_run_graphs` (Epics 9, 4, 7) — maximize `resource_coverage` with zero orphan assets.
4. `core_constructive_ratio` (Epic 5) — raise `constructive_ratio` by replacing repeatable LLM checks with scripts and gates.
5. `executor_hygiene_template` (Epic 10) — maintain `hygiene_score` at zero violations and keep the project exportable as a template.

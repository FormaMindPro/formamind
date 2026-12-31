# Project Settings vs. Project Templates (Epic 10)

A Forma project strictly separates **local project configuration** (what belongs only to this workspace) from **reusable project templates** (portable blueprints packaged under Epic 10). Mixing them leaks project secrets, site domains, and local overrides into shared templates.

## 1. Current Project Settings (Local Only)

These files govern the active project and are never packed into a portable template as-is:

| File / Directory | Purpose | Lifecycle |
|---|---|---|
| `project/config/PROJECT.md` | Project language, `k:template` binding (`name`, `source`, `status`), epics, thresholds, routes, node tooling, references | Lives with the project; `k:template` updates when a template is applied |
| `project/config/RULES.md` | Project-level operational rules, deployment policies, and restrictions | Read by every node before work; stays project-specific |
| `project/config/models.json` | Project model registry and `role x engine` bindings | Tuned per host and active engines |
| `project/extensions/custom/` | Project-only roles, skills, scripts, and hooks | Highest extension layer; always overrides `template/` and engine defaults |
| `project/ops/MARKET.md` | Market & promotion brief produced by `project-setup` Step 6 (`market-interview`), or explicit `status: skipped` with a one-line reason | Local project context; never silently omitted during onboarding |

Local credentials and site endpoints live strictly in `.env` and `project/VARS/credentials.md` (prohibition 15), never in templates or manuals.

### Project Setup Step 6: Market & Promotion Interview (`market-interview`)

During initial onboarding (`project-setup`), Step 6 runs `market-interview` as the standard second interview for product projects (via `forma-grill-with-ui` **Market interview** preset or terminal `grilling`): five structured rounds covering audience & dominant stake, territory & listening channels, offer & proof before commitment, content & distribution formats, and feedback loop back to product. The result is recorded in `project/ops/MARKET.md`, seeds initial market/promotion goal(s) in `project/goals/`, and may trigger `market.scan_requested` in Epic 4 `Describer`. For purely internal, technical, or infrastructure projects with no external audience, the human may explicitly opt out — `project-setup` records `status: skipped` and a one-line reason in `project/ops/MARKET.md` rather than skipping silently.

## 2. Project Templates (Epic 10)

A **Project Template** packages a repeatable workflow for a class of projects (route, anonymized goals, shared skills/scripts, role definitions, and connector variable stubs):

| Artifact | Purpose | Where It Lives |
|---|---|---|
| `project/config/ROUTE.md` | Step-by-step realization route, `Passed` factual log, choice points, and 5th-interview-position reference | `ROUTE.md` in a packed template; `project/config/ROUTE.md` in a project |
| `template.json` / `project/config/TEMPLATE.json` | Manifest (`schema: "forma-template@1"`, `name`, `version`, `description`, `route`, `extensionsLayer`, `configStubs`, `mcp`, `anonymize`) | Template root (`template.json`) or project config (`TEMPLATE.json`) |
| `project/extensions/template/` | Extension layer provided by the template (`shared/skills/`, `shared/scripts/`, `<engine>/...`) | Synced across all active engine folders via `extensions.sync(root)` |
| `mcp.json` | Connector manifest listing server names, types, URL templates (`<site-host>`), and `envNames` / `headerNames` without secret values | Template root (`mcp.json`) or `project/config/template-mcp.json` |
| `goals/` | Anonymized goal stubs derived from confirmed project experience | Packed template `goals/` directory |

### Extension Layer Precedence

`extensions.cjs` discovers all active engine adapters via `engines.cjs::loadAdapters(root)` and copies extensions in layer order (later layer wins on the same relative destination):

1. `project/extensions/<engine>/` (legacy direct layer)
2. `project/extensions/template/` (applied template layer; `shared/skills/` and `shared/scripts/` distribute to every active engine's declared `skillsDir` and `scriptsDir`)
3. `project/extensions/custom/` (local project layer; always wins over `template/`)

## 3. CLI Commands (`forma template`)

All template operations are exposed through `forma template` (and `.forma/extensions/template-cli.cjs`):

- `forma template list [--root <dir>] [--json]` — lists available built-in and local templates alongside the current `k:template` state (`name`, `source`, `status`) from `project/config/PROJECT.md`.
- `forma template check [--root <dir>] [--dir <templateDir>] [--json]` — validates `ROUTE.md` presence and heading structure, checks `template.json` / `TEMPLATE.json` against `forma-template@1`, and scans `project/extensions/template/` (or `<templateDir>`) through `plumb-scrub.cjs` for secret values, emails, local home paths, and unmasked site hosts.
- `forma template pack --name <name> [--root <dir>] [--out <dir>]` — packs a portable template package (`template.json`, `ROUTE.md`, anonymized `goals/`, `extensions/` from `project/extensions/template/`, and secret-free `mcp.json`), failing closed if any secret residue remains.
- `forma template apply <name-or-spec> [--root <dir>] [--yes]` — applies a built-in (`formastack`) or custom external template (`github:<owner>/<repo>[#ref][//subdir]`, git/https URL, or local path) to a project, installs its extensions into `project/extensions/template/`, runs `extensions.sync(root)` to populate every active engine folder, refreshes role mirrors, and updates `k:template` in `project/config/PROJECT.md`.

### Built-in vs. Custom External Templates

Forma ships with two built-in options: `none` / `default` (zero template, route formed in the interview) and `formastack` (Coolify + WordPress business stack). Any user or team can also pass their own external `forma-template@1` template outside the engine during installation or later:

- `npx formamind@latest init --template formastack` (built-in FormaStack)
- `npx formamind@latest init --template github:<owner>/<repo>[#ref][//subdir]` (custom GitHub template)
- `npx formamind@latest init --template https://github.com/<owner>/<repo>.git` (git URL)
- `npx formamind@latest init --template ../my-custom-template` (local directory)

External templates are cloned into a temporary directory, checked for `template.json` (`forma-template@1`), symlink safety, and required consents before writing into `project/extensions/template/`. Local overrides in `project/extensions/custom/` always take precedence.

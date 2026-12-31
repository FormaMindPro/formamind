# 10. Project template

View code: `template` · the template is what a project starts from and relies on: an empty `project/` skeleton and optional template plugins for a specific kind of work.

| | |
|---|---|
| **What is inside** | the project skeleton (`templates/_scaffold/<lang>/`), template plugins (`templates/<name>/`), the engine section-8 template (`docs/ENGINE-8-TEMPLATE.md`) |
| **Who chooses** | the human - in the interview (section 6); a template plugin is installed separately on top of base Forma |
| **Who confirms** | the human |

## Project skeleton

`templates/_scaffold/en` and `templates/_scaffold/ru` are the starting `project/` tree in two languages: `adr`, `brief`, `cards`, `config`, `docs`, `experience`, `extensions`, `goals`, `mockups`, `ops`, `reference`, `VARS`. `config/` holds the stubs `PROJECT.md`, `CONFIG.md`, `models.json`, `STRUCTURE.md`, `resources.rules.json`. The skeleton carries no trace of a concrete project (prohibition 16): everything project-specific is born inside the project.

## Template plugins & workspace hygiene (`Executor`)

Epic 10 is owned by the **`Executor`** helper under `Core` (`core_only`): it maintains project directory order and hygiene (`HYGIENE.json`, `hygiene-check.cjs`), config cleanliness, and template export readiness.

Built-in engine templates: the bare scaffold (`default`/`none`) and `formastack` (`FormaStack` — WordPress + Coolify business stack, `templates/formastack/`). Custom external templates outside the engine attach via `forma init --template <spec>` or `forma template apply <spec>` (local path, `github:<owner>/<repo>[#ref][//subdir]`, or git URL; see `02-setup/TEMPLATES.md`). Concrete project and site data lives only in `project/`.

## Template version

The installer writes the version into `project/config/PROJECT.md`, block "Project template" (source: `<name>@<version>`), so a project always shows which template version it stands on. The template's version lives in its `.claude-plugin/plugin.json`, every change is a line in its `CHANGELOG.md`.

## Engine section template

`docs/ENGINE-8-TEMPLATE.md` is the stub of section 8 for a new engine: whatever belongs to one engine lives in its section 8, not in the common law.
# 8. Engine architecture in ZCode

Закон — `AGENTS.md` (Contract 1, без корневой обёртки). Зона правок: `.zcode/` и `.devtool/features`. Проба возможностей: `.zcode/.state/capabilities.json`.

* **Роли и изоляция (Contract 2):** `.zcode/agents/` (зеркало через `node .zcode/scripts/gen-roles.cjs`; скиллы `.forma/skills/`, скрипты `.forma/scripts/`). `Agent` запускает подагентов; промпты через `dispatch-prompt.cjs` (скрабинг `--note`). Деградированный режим (`degraded-mode.md`): метки `[STAGE: SPEC] → [STAGE: KIT] → [STAGE: RUN] → [STAGE: INTENT]`, объявляется человеку до старта.
* **Сессия, хуки и доверие (Contract 3, Contract 6, Contract 10):** главная сессия = `Intent` (обязательным первым действием при открытии сессии, до обработки запросов, прочитать `.zcode/agents/on-demand/intent-session-start.md` и `intent.md`). Хуки в `.zcode/config.json` (`SessionStart` `cli.cjs gate|backlog`, `UserPromptSubmit` `unlock-delete.cjs`, `PreToolUse` `guard-destructive.cjs` и `guard-write-boundaries.cjs` с ускорителем `.forma/bin/forma-core.exe` и `credentials-zone.cjs`, `PostToolUse` `auto-graphs.cjs`); плагин `.zcode/plugins/forma-hooks` (`names-context.cjs`, Contract 10). Проектные хуки требуют доверия в `~/.zcode/security/workspace-hook-trust-v1.json` (`workspace_hooks_pending_trust` -> `workspace_hooks_trusted_persistent`, перевыдавать после правки `.zcode/config.json`, проверка `node .zcode/scripts/hooks-trust.cjs`).
* **Продолжение и расход (Contract 4, Contract 5):** `SendMessage` по `agent_<id>`. Журнал `~/.zcode/cli/rollout/model-io-sess_<id>.jsonl`; запись через `card-subagent-spend.cjs` (`spend-line.md`, нет данных -> `unknown`). Тег движка: `zcode:`.
* **Доска, Отвес и проверка (Contract 7, Contract 8, Contract 9):** доска через `.forma/board/*` (`new-card.cjs`, `card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs`). Отвес: `plumb-run.cjs` и локальный `.zcode/agents/plumb.md` (скрабинг, откат в семью); помощники `broker.md`, `executor.md`. Проверка: `gen-roles.cjs --check`, `engines.cjs check zcode`, `node .zcode/tests/test-zcode-adapter.cjs`, `hooks-trust.cjs`, `sync-engines.cjs --check`.

## Models per node

Дефолты в `nodeModels` `.zcode/forma-adapter.cjs` (ставит `gen-roles.cjs`). <!-- k:zcode.node_defaults -->

| Узел | Модель | Усилие |
| --- | --- | --- |
| Intent | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Spec | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Kit | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Run | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Core | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |

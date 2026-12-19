# 8. Engine architecture in ZCode

Факты движка ZCode. Закон — `AGENTS.md`. Проверка зоны — `node .zcode/tests/test-zcode-adapter.cjs`; проба возможностей — `.zcode/.state/capabilities.json`.

## Root rules (Contract 1: constructive)

Корень читает `AGENTS.md` (обёртки нет). Роли узлов — `.zcode/agents/` (зеркало `.claude/agents/`, собирает `node .zcode/scripts/gen-roles.cjs`; доп. профили — `executor.md`, `run/run-protocol-rust.md`). Скиллы — `.forma/skills/`, общие скрипты ядра — `.forma/scripts/`.

## Isolation of nodes (Contract 2: constructive)

`Agent` вызывает подагентов из `.zcode/agents/`: `intent`, `spec`, `kit`, `run`, `core`, `plumb`, `extractor`, `asset-describer`, `broker`, `verifier` (`verifier` — read-only-on-workspace исполнитель тестов/ворот, временные файлы только в `project/cards/card-NNN/work/` или `R:/forma-tmp/`, строгий JSON). Профиль `run-protocol-rust.md` собирает/проверяет `forma-core`. Шапка генератора переименовывает инструменты (`mcp_browser` вместо `mcp__chrome-devtools__*`). Запреты 1 и 7 держатся конструкцией.

**Деградированный режим** (`degraded-mode.md`): если роли не зарегистрированы в реестре агента, стадии идут в одном контексте под метками `[STAGE: SPEC] → [STAGE: KIT] → [STAGE: RUN] → [STAGE: INTENT]`, о деградации объявляется человеку до старта.

**Диспетч-промпты** (§4, §6): `node .forma/scripts/dispatch-prompt.cjs --node <Node> --card <путь> [--marker <маркер>] [--note "текст"]` (`--note` скрабится fail-closed, запрет 17).

## Main session = `Intent` (§1) (Contract 3: constructive)

Главная сессия читает `intent.md` первым действием. Конфиг-хуки `.zcode/config.json` (`hooks.enabled: true`) доставляют ворота, беклог, синхронизацию и охрану; плагин `.zcode/plugins/forma-hooks` (Contract 10) работает без доверия workspace.

| Событие | Хук (`.zcode/config.json` / плагин) | Назначение |
| --- | --- | --- |
| `SessionStart` (`startup\|resume\|clear\|compact`) | `cli.cjs gate --json`, `cli.cjs backlog --json`, `broker-sync.cjs --bg`, `archivist-sync.cjs --bg` | Контекст ворот старта (§3) и беклога через `hookSpecificOutput.additionalContext` (конструктивно, не блокирует); фоновая синхронизация. |
| `UserPromptSubmit` | `.zcode/hooks/unlock-delete.cjs`, плагин `forma-hooks` (`names-context.cjs`) | Разовый маркер `.zcode/.state/.delete-unlock` по фразе; Contract 10: человеческие имена для кодов из `.forma/i18n/names.cjs` (fail-open). |
| `PreToolUse` (`Bash`, `PowerShell\|...`) | `.zcode/hooks/guard-destructive.cjs` | Блокирует удаление защищённых путей (`.forma/rules/protected-paths.json`, включая `.zcode`, `zcode-8.md`); код 2 → `permissionDecision: "deny"`. |
| `PreToolUse` (`Write\|Edit\|Read\|...`) | `.zcode/hooks/guard-write-boundaries.cjs` | Защита закона, карточек, границ `Run`/`verifier`, `Kit`-периметра, политики CLI (`command-policy.cjs`), сканер секретов `credentials-zone.cjs`. |
| `PostToolUse` (запись файлов) | `.forma/scripts/auto-graphs.cjs touch` | Пометка графов при правке файлов. |

**Факты хоста (ZCode 0.18.0) и доверие:** пути хуков разрешаются от `cwd` (в подкаталоге хост блокирует скрипт). Проектный хук требует постоянного доверия workspace (`~/.zcode/security/workspace-hook-trust-v1.json`): до выдачи в журнале `workspace_hooks_pending_trust`, после `node "<ZCode>/resources/glm/zcode.cjs" hooks trust grant --workspace "<корень>" --all-current --bundle-digest <дайджест>` — `workspace_hooks_trusted_persistent`. **После любой правки `.zcode/config.json` доверие выдаётся заново**; статус проверяет `node .zcode/scripts/hooks-trust.cjs`.

## Continuation of the same `Run` (Contract 4: constructive in mechanism and in the record)

`SendMessage` по `agent_<id>` возобновляет завершённого подагента со своим контекстом (механизм контракта хоста; в пробе `observedLive: null`).

## Spend fields (§3) (Contract 5: constructive)

Тег — `zcode:` (`engineTagRe` читает метку из адаптера). Хост пишет журнал в `~/.zcode/cli/rollout/model-io-sess_<id>.jsonl` (`transcriptsDir`). Строку расхода пишет вызывающий узел после возврата через `card-subagent-spend.cjs` (разбор и ручной формат — `spend-line.md`; нет стенограммы — `unknown` с причиной, не ноль; `writer: null`). Денежный слой: `.zcode/scripts/go-cost.cjs` (только для отчёта «Экономика», не в строку §3; без `opencode.allowance` — `unknown`).

## Deletion and boundary guards (§1, §2, §5, §6) (Contract 6: constructive)

`guard-destructive.cjs` и `guard-write-boundaries.cjs` вызывают нативный ускоритель `.forma/bin/forma-core.exe` (`guard PreToolUse`, отключается `FORMA_DISABLE_NATIVE=1`) с прозрачным откатом на JS-ядро (`.forma/rules/guard-delete.cjs`, логика границ, `credentials-zone.cjs`). Все три хука зоны поддерживают `--selftest`.

## The board and the card path (Contract 7: constructive)

Общее ядро (`.forma/board/*`): `new-card.cjs`, `card-move.cjs`, `check-board.cjs`, закрытие цикла — `core-close-cycle.cjs`. Предложения `Core` по балансу — в эпик `balance`. Ключи зон и снаряжения — английские (§6).

## The Plumb (Contract 8: constructive)

Драйвер `plumb-run.cjs`, настройка `PROJECT.md` («Маршруты»). Локальный исполнитель — `.zcode/agents/plumb.md` (через `Agent`); перед внешней моделью — скрабинг (запрет 17), при отказе — откат в семейный исполнитель. Строку чтения пишет `Spec`.

## The Broker (Contract 8 helper: constructive)

`.zcode/agents/broker.md` (дешёвая модель, `low`, чтение + bash, без контекста проекта, строгий JSON, `omitClaudeMd: true`). Зовут `Spec`/`Kit` для оценки доступности, цены и задержки ресурсов (чтение, не покупка; секреты — только по имени и статусу, запрет 15).

## Preflight verification (Contract 9: constructive)

`node .forma/dashboard/lib/engines.cjs check zcode` (код 0), `node .zcode/tests/test-zcode-adapter.cjs`, `node .zcode/scripts/hooks-trust.cjs`, `node .claude/scripts/sync-engines.cjs --check`.

## Names reminder (§1, prohibition 20) (Contract 10: constructive)

Плагин `.zcode/plugins/forma-hooks` (`marketplace.json`) регистрирует `UserPromptSubmit` → `hooks/names-context.cjs`: добавляет имена из `.forma/i18n/names.cjs` (карточки включая `done/`, цели `GOAL.md`, ключи `keys.json`) в `hookSpecificOutput.additionalContext`, fail-open (пустой stdout, код 0). Проверка: `test-zcode-adapter.cjs`.

## Models per node

Дефолты узлов объявлены в `nodeModels` файла `.zcode/forma-adapter.cjs`; `project/config/PROJECT.md` («Дефолты узлов») сводит их в нижнем регистре. <!-- k:zcode.node_defaults -->

| Узел | Модель | Усилие |
| --- | --- | --- |
| Intent | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Spec | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Kit | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Run | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Core | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |

Генератор `.zcode/scripts/gen-roles.cjs` ставит узлам `model` из `nodeModels` (с суффиксом `$<усилие>` для адреса с провайдером), прочим ролям — из `project/config/models.json`. Нечитаемый источник — отказ с именем файла.

## Zone of edits

`.zcode/` и `.devtool/features` (`writeZones`). Правка чужих папок — возврат по маршруту (запрет 12).

## Охрана реквизитов (§5, запрет 15: платформенная PreToolUse + дисциплина)

Секреты (ключи, токены, пароли, PEM) — только в `.env` и `project/VARS/credentials.md`. `PreToolUse` `guard-write-boundaries.cjs` (`forma-core` / `credentials-zone.cjs`) блокирует запись значений (код 2); без доверия хуков или перед коммитом прогонять `node .forma/board/checks/credentials-zone.cjs --file <путь>`. Ссылки `[[name]]` и `VARIABLE_NAME` разрешены всегда.

## Verification of this zone

```
node .zcode/scripts/gen-roles.cjs --check
node .forma/dashboard/lib/engines.cjs check zcode
node .zcode/tests/test-zcode-adapter.cjs
node .claude/scripts/sync-engines.cjs --check
```

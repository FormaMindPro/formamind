# 8. Engine architecture in ZCode

Факты движка ZCode, которых не знает закон. Закон — `AGENTS.md`. Проверка зоны — `node .zcode/tests/test-zcode-adapter.cjs`; проба возможностей — `.zcode/.state/capabilities.json` (пишет доказуемое; недоказуемое — `null`/`false` с причиной).

## Root rules (Contract 1: constructive)

Корень читает `AGENTS.md` — единственный закон, обёртки нет. Роли узлов — `.zcode/agents/` (зеркало `.claude/agents/`, собирает `node .zcode/scripts/gen-roles.cjs`; дополнительные профили зоны — `verifier.md`, `run/run-protocol-rust.md`). Скиллы движок читает нативно из `.forma/skills/`, копий не держит. Общие скрипты ядра берутся из `.forma/scripts/` (зависимость по имени, не владение).

## Isolation of nodes (Contract 2: constructive)

`Agent` вызывает подагентов в отдельных контекстах. Хост регистрирует роли типами из `.zcode/agents/`: `intent`, `spec`, `kit`, `run`, `core`, `plumb`, `extractor`, `asset-describer`, `broker`, `verifier` (исполнитель Отвеса носит одно имя во всех зонах; `verifier` — read-only исполнитель тестов и ворот для `Core` и `Intent`, пишет временные артефакты только в `project/cards/card-NNN/work/` или `R:/forma-tmp/` и возвращает строгий JSON). В `agents/run/` добавлен профиль `run-protocol-rust.md` для сборки и проверки нативного Rust-ядра `forma-core`. Источник — эта зона: шапка несёт переименования инструментов, существующие только в её генераторе (`mcp_browser` вместо `mcp__chrome-devtools__*`). Живая делегация вернулась с метаданными вызова (токены, длительность, id) — запреты 1 и 7 держатся конструкцией.

**Деградированный режим** (`degraded-mode.md`): пока роли не зарегистрированы, стадии идут в одном контексте под метками `[STAGE: SPEC] → [STAGE: KIT] → [STAGE: RUN] → [STAGE: INTENT]`, проверки — по осмотрённым фактам, деградация объявляется человеку до старта. Реестр типов агента читается в начале сессии: факт проверяется, не предполагается.

**Диспетч-промпты** (§4, §6): `node .forma/scripts/dispatch-prompt.cjs --node <Intent|Spec|Kit|Run|Core> --card <путь> [--marker <маркер>] [--note "текст"]` — одно аудируемое место. Шаблон несёт маркер первой строкой, адрес карточки (вся инструкция — карточка) и формат возврата; `--note` проходит скраб скриптом, не моделью (запрет 17): секретоподобный остаток — отказ fail-closed. Диспетчер зоны собирает промпты этим скриптом, не от руки.

## Main session = `Intent` (§1) (Contract 3: constructive)

Главная сессия читает `agents/intent.md` первым действием. Ворота старта (§3) и дайджест беклога доставляют конфиг-хуки `.zcode/config.json` (`hooks.enabled`, `SessionStart`, matcher `startup|resume|clear|compact`): `node .forma/i18n/cli.cjs gate --json`, `... backlog --json`; ответ строгим JSON хост вкладывает в контекст. На том же `SessionStart` фоново запускаются `.forma/scripts/broker-sync.cjs --bg --ttl-hours 12` и `.forma/scripts/archivist-sync.cjs --bg --event idle`, а на `PostToolUse` по файловым инструментам записи — `.forma/scripts/auto-graphs.cjs touch`. Ворота конструктивны: не блокируют, при ненастроенном проекте открывают карточку настройки, пустой беклог молчит. Недоверенный хук молча не исполняется. Роль `Intent` хуком не доставляется — читается вручную.

## Host facts (observed on ZCode 0.18.0)

- **События:** `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `Stop`, `SubagentStop`.
- **Объявление:** `.zcode/config.json`, `hooks.events.<Event>` = группы `{ "matcher"?, "hooks": [{ "type": "process", "command", "args", "timeoutMs" }] }`; `matcher` — имя инструмента (`Bash`, `Write|Edit`) или причина старта (`startup|resume|clear|compact`) у `SessionStart`; без него — всё событие.
- **Вход:** JSON на stdin — `hook_event_name`, `session_id`, `cwd`, `transcript_path`, `permission_mode`; на инструментах ещё `tool_name`, `tool_input`, `tool_use_id`; на `UserPromptSubmit` — `prompt`; подстановки `${ZCODE_PROJECT_DIR}`, `${ZCODE_PLUGIN_ROOT}`.
- **Выход:** код 0 — stdout как JSON (`hookSpecificOutput.additionalContext` дописывает контекст); код 2 на `PreToolUse` — отказ (`permissionDecision: "deny"`, причина в stderr); код 2 на прочих — остановка хода; прочий код — сбой хука.
- **Проверка скрипта:** SHA-256 файла хука сверяется со снимком доверия, путь из объявления разрешается от `cwd`. При `cwd` — подкаталоге проекта (`.forma/protocol`) хуки молча блокируются (`workspace_hook.script_verification_blocked`, `reasonCode: workspace_hook_script_unavailable`, `currentState: missing`), при `cwd` = корне исполняются (`hook.run.allowed`, `sourceKind: project`); доверие при этом `trusted_persistent`, и `hooks-trust.cjs` блокировку не видит.
- **Журнал:** `hook.run.allowed` — только `PreToolUse` (`context.source`, `sourceKind` = `project`/`plugin`/`user`, `matcher`, `hookIndex`, `toolName`; проектный хук — `project.workspace-hook-0-PreToolUse-0-0`). `SessionStart` оставляет `hook.session_start_context.resolved` (`result: written` — контекст доставлен), отдельной записи `hook.run` нет; `UserPromptSubmit` `hook.run` не оставляет — исполнение видно по следствию (маркер фразы). Наблюдено: ворота и беклог доставлены, охрана отклонила `rm` (код 2), слушатель поставил маркер.
- **Доверие:** проектный хук исполняется только после постоянного доверия workspace — до этого `workspace_hooks_pending_trust` и `config_project_hooks.pending_trust` в журнале, молча не срабатывает; строка пишется и при выданном доверии (4/4 `trusted_persistent`), поэтому состояние судят по `hooks trust status` / `node .zcode/scripts/hooks-trust.cjs` и по исполнению. Выдача: `node "<каталог ZCode>/resources/glm/zcode.cjs" hooks trust grant --workspace "<корень>" --all-current --bundle-digest <дайджест>`; дайджест и состояние печатает `hooks trust status --workspace "<корень>" --json`, ответ — `workspace_hooks_trusted_persistent`. Доверие привязано к дайджестам связки и объявления: **после любой правки `.zcode/config.json` выдаётся заново**; хранилище — `~/.zcode/security/workspace-hook-trust-v1.json` (`workspaceIdentity`, `hookDeclarationDigest`, `bundleDigestAtGrant`). Хук плагина (`plugins/forma-hooks/hooks/hooks.json`) доверия не требует (Contract 10).

## Continuation of the same `Run` (Contract 4: constructive in mechanism and in the record)

`SendMessage` по `agent_<id>` возобновляет завершённого подагента в фоне со своим контекстом. Механизм задокументирован контрактом хоста; живого наблюдения нет — в пробе `observedLive: null`, не `true`.

## Spend fields (§3) (Contract 5: constructive)

Тег — `zcode:`; `engineTagRe` строится из меток загруженных адаптеров, тег попадает в белый список самим фактом адаптера.

Журнал модель-IO пишет хост: `~/.zcode/cli/rollout/model-io-sess_<id>.jsonl` — запись на вызов, поля `inputTokens`, `outputTokens`, `totalTokens`, `cacheReadTokens`, `cacheWriteTokens` и провайдерские `input_tokens`, `output_tokens`, `cache_read_input_tokens`; читает `transcriptsDir`. Своего писателя строки §3 нет: её пишет вызывающий узел одной командой после возврата (общий `card-subagent-spend`, канонические суммы из стенограммы; для фонового вызова — раньше, пока стенограмма жива); стенограммы нет — `unknown` с причиной, не ноль. Живого писателя в пробе нет (`writer: null`).

Денежный слой: `cost: { script, label, currency, ttlMs }`, у ZCode — `.zcode/scripts/go-cost.cjs` (лимиты Go 5 ч / неделя / месяц, цены и потолки по моделям, оценка по токенам); ядро зовёт `node <script> --json --project`, блок «Экономика» — только при отчёте. Долларовая оценка в строку §3 не попадает (строка — по факту вызова); `opencode.allowance` хост не сохраняет — `unknown`, не ноль.

## Deletion and boundary guards (§1, §2, §5, §6) (Contract 6: constructive)

`.zcode/config.json` подключает шелл-хуки `PreToolUse` (`Bash` и `PowerShell|pwsh|powershell|run_command|cmd`) → `.zcode/hooks/guard-destructive.cjs`, файловые хуки `PreToolUse` (`Write|Edit|MultiEdit|Read|write_file|edit_file|replace_file_content|multi_replace_file_content|write_to_file|read_file`) → `.zcode/hooks/guard-write-boundaries.cjs` и `PostToolUse` для файловой записи → `.forma/scripts/auto-graphs.cjs touch`. Оба `PreToolUse`-хука сначала вызывают нативный ускоритель `.forma/bin/forma-core.exe` (`forma-core` на POSIX) командой `guard PreToolUse` (отключается флагом `FORMA_DISABLE_NATIVE=1`), а при отсутствии бинарника, ошибке, таймауте или невалидном ответе прозрачно откатываются на JS-ядро: `.forma/rules/guard-delete.cjs` (fail-closed для удаления) и логику `guard-write-boundaries.cjs` (write-law, write-cards, run-boundaries, границы `verifier`, kit-scope, прямой вызов внешних CLI-агентов и PreToolUse-скан реквизитов через `.forma/board/checks/credentials-zone.cjs`). Реестр `protected-paths.json` (`.zcode` и `zcode-8.md` в нём), рекурсивные маски и разовый маркер сохраняются. Отказ — код 2 и stderr, хост превращает его в `permissionDecision: "deny"`. Фразу человека ловит `UserPromptSubmit` `.zcode/hooks/unlock-delete.cjs` и ставит `.zcode/.state/.delete-unlock` в своей зоне; охрана гасит маркер на первом разрешённом действии, следующее снова отклоняется. Все три хука несут `--selftest`. Недоверенный хук молча не срабатывает — после правки `.zcode/config.json` доверие выдаётся заново; состояние называет `node .zcode/scripts/hooks-trust.cjs` (красная строка, ненулевой код).

## The board and the card path (Contract 7: constructive)

Доска и карточки — общее ядро (`.forma/board/*`): `new-card.cjs`, `card-move.cjs`, `check-board.cjs` вызываются как есть. Атомарное закрытие цикла `Core` (запись строки в `## Cycles` файла `GOAL.md` + `card-move.cjs --to core-close` с откатом `GOAL.md` при ошибке) — `node .forma/board/core-close-cycle.cjs --goal <goal-label> --verdict <reached|not-reached> --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] <NNN…>`. Предложения `Core` по балансу идут в эпик с кодом `balance` (не `efficiency`). Ключи зон и снаряжения — английские (§6); неанглийский ключ останавливает проверку доски.

## The Plumb (Contract 8: constructive)

Отвес — общий драйвер ядра (`plumb-run.cjs`), настройка в `PROJECT.md`, «Маршруты». Только этот движок: исполнитель зоны — профиль `plumb` (`.zcode/agents/plumb.md`, модель в шапке); подагенты-измерения — через `Agent`; скрабинг перед внешней моделью — запрет 17, без него вызов падает в семейный исполнитель. Строку чтения пишет `Spec` сразу после возврата.

## The Broker (Contract 8 helper: constructive)

Помощник `broker` — вне пяти узлов, профиль `.zcode/agents/broker.md` (дешёвая модель зоны, усилие `low`, чтение и bash, без контекста проекта, строгий JSON, `omitClaudeMd: true`). Зовёт `Spec` перед записью снаряжения, чья годность упирается в ресурс — провайдер, CLI, MCP-сервер, модель, реквизит, его цену или задержку; `Kit` — когда снаряжение упирается в то же. Он описывает наличие, меряет задержку, называет точную связку для подключения нехватки и сверяет класс цены с ценностью; это чтение, не покупка. Реквизит называет по имени переменной и статусу, никогда значением (запрет 15); маршрут, карточка и годность роли — не его предмет: он так и говорит, карточка идёт по таблице маршрутов (`AGENTS.md` §2).

## Preflight verification (Contract 9: constructive)

Перед работой: `node .forma/dashboard/lib/engines.cjs check zcode` (код 0), `node .zcode/tests/test-zcode-adapter.cjs`, `node .zcode/scripts/hooks-trust.cjs` (все хуки `trusted_persistent` либо «skip» без хоста), `node .claude/scripts/sync-engines.cjs --check` (без нарушений по зоне). Тест соответствия — единственная сверка зоны с ECONOMY.md; сверка движков находит адаптер по файлу §8.

## Names reminder (§1, prohibition 20) (Contract 10: constructive)

Плагин `.zcode/plugins/forma-hooks` (marketplace `.zcode/plugins/marketplace.json`) регистрирует `UserPromptSubmit` → `hooks/names-context.cjs`: хук читает `prompt` и при протокольных кодах отдаёт `hookSpecificOutput.additionalContext` с именами из `.forma/i18n/names.cjs` — карточка по заголовку доски (включая `done/`), цель по `GOAL.md`, маршруты, надстройки, разделы и запреты по `keys.json`; fail-open — пустой stdout, код 0.

Хук — напоминание, не проверка ответа. Плагин вступает в силу после добавления `.zcode/plugins` локальным marketplace, установки и включения `forma-hooks` и новой сессии. Живая доставка не наблюдалась; машинно проверены манифест, регистрация, форма вывода и fail-open — `test-zcode-adapter.cjs`.

## Models per node

Дефолты узлов объявлены в зоне — `nodeModels` файла `.zcode/forma-adapter.cjs`; здесь правится дефолт, `project/config/PROJECT.md` («Дефолты узлов») — сводка, её zcode-колонка сходится с объявлением по нижнему регистру. <!-- k:zcode.node_defaults -->

| Узел | Модель | Усилие |
| --- | --- | --- |
| Intent | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Spec | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Kit | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |
| Run | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash` / OpenCode Go `opencode-go-chat/deepseek-v4.1-flash`) | high |
| Core | `GLM-5.3-Flash` (`account:zai-individual-coding-plan/GLM-5.3-Flash`) | high |

Рантайм зоны — GLM (Z.AI) по `account:zai-individual-coding-plan/GLM-5.3-Flash` (дефолт `nodeModels` в `.zcode/forma-adapter.cjs`), внешний канал привязки в проектном реестре — OpenCode Go (`opencode-go-chat/deepseek-v4.1-flash`), уровни `low | high | max`. Модель зеркала ставит генератор: узел — из объявления зоны (launchable-адрес с суффиксом усилия); роль вне узлов — первый кандидат привязки `project/config/models.json` или `default_model` строки zcode, голым id. Нечитаемый реестр или объявление — падение с именем файла, дефолта из памяти нет. Перегенерация — генератором, сверка `--check`; усилие строки вызова правит вызывающий узел по §3.

## Zone of edits

Движок пишет только в `.zcode/` и карточки (`.devtool/features`) — `writeZones` адаптера. Чтение общих скриптов и закона — зависимость; правка чужих папок — возврат по маршруту (запрет 12).

## Охрана реквизитов (§5, запрет 15: платформенная PreToolUse + дисциплина)

Значения реквизитов (API-ключи, токены, пароли, PEM-ключи) живут только в `.env` в корне и `project/VARS/credentials.md` (шаблон `.env.example` разрешён). Хук `PreToolUse` `.zcode/hooks/guard-write-boundaries.cjs` (через нативный `forma-core guard PreToolUse` с JS-откатом на `.forma/board/checks/credentials-zone.cjs`) блокирует запись значений секретов до попадания на диск (код 2, без вывода самого значения), после выдачи доверия workspace на `.zcode/config.json`. Дополнительно перед коммитом или в сессии без доверия хуков узел прогоняет `node .forma/board/checks/credentials-zone.cjs --file <путь>`; находка останавливает запись (fail-closed). Ссылки по имени — `[[name]]` для VARS/, `VARIABLE_NAME` для `.env` — значениями не считаются и разрешены всегда.

## Verification of this zone

```
node .zcode/scripts/gen-roles.cjs --check          # зеркало ролей синхронно с .claude/agents
node .forma/dashboard/lib/engines.cjs check zcode  # контракт адаптера, код 0
node .zcode/tests/test-zcode-adapter.cjs           # §8, форма, паритет, расход, чистота зоны
node .claude/scripts/sync-engines.cjs --check      # сверка движков, нарушений по зоне нет
```

# Контракт движка (ENGINE-CONTRACT)

Спецификация определяет контракт взаимодействия между общим ядром протокола Форма и адаптером конкретного движка (`.claude/`, `.agents/`, `.codex/`, `.zcode/`, `.dsh/` и др.).
Каждый движок в своём разделе §8 обязан явно объявить по каждому из десяти контрактов: выполняется ли он **конструктивно** (платформой, хуками, гардом, независимым журналом) либо держится на **дисциплине** (удерживается осознанностью узла, если механизм платформы физически недоступен).

---

## Десять контрактов движка

### 1. Корневые правила (`root-rules`)
- **Что гарантирует:** Разделы 1–7 `AGENTS.md` являются единственным источником закона. Адаптер движка не дублирует §§1–7 в своих файлах и не кладёт корневую обёртку (`CLAUDE.md`, `GEMINI.md` и т.п.).
- **Чем доказывается:** Нативный импорт (`@AGENTS.md`) или нативное чтение; проверяется кросс-движковой проверкой репозитория `node .claude/scripts/sync-engines.cjs --check` (общедвижковые рантайм-скрипты живут в `.forma/scripts/`; `sync-engines.cjs` остаётся проверкой слоя протокола).

### 2. Изоляция узлов (`isolation`)
- **Что гарантирует:** Физическое разделение контекстов между `Intent`, `Spec`, `Kit`, `Run` и `Core` во исполнение запретов 1 (независимое подтверждение) и 7 (чистый контекст). По умолчанию все задачи по нарезке, оснастке и коду делегируются изолированным субагентам (при необходимости параллельно), пока человек явно не скомандует «Действуй сам».
- **Помощники вне пяти узлов:** `plumb`, `broker`, `archivist`, `asset-describer` и единый помощник `Core`/`Intent` `executor.md` (режимы `suite | dossier | graph`, строгий 14-польный JSON в режиме `suite`; приоритет — безмодельный `.forma/scripts/executor-run.cjs`; уводит временные файлы на `R:\forma-tmp` / `FORMA_TEST_TMP` / `os.tmpdir()`; запись вне `project/cards/card-NNN/work/`, `R:/forma-tmp/`, `.forma/living/core-*.json` и `graphify-out/**` блокируется гардом).
- **Изоляция параллельных агентов через worktree:**
  1. Каждый параллельный агент исполняет карточку в отдельном `git worktree` (своя ветка от `dev`, управляется `.forma/scripts/worktree-lane.cjs`), исключая загрязнение общего рабочего дерева.
  2. Коммит агента содержит только явные пути его карточки (`--card` или `--files`), вместо неселективного `git add -A`.
  3. Доска (`.devtool/features/`), `JOURNAL.md` и реестры расходов (`.ledger`) остаются общими и пишутся в основное рабочее дерево через `--root`.
  4. Слияние веток worktree в `dev` сериализовано (по одной ветке за раз) с обновлением указателя сабмодуля протокола.
  5. Нумерация карточек не переоткрывается: атомарная резервация `.claim-card-NNN` защищает от гонки номеров.
- **Чем доказывается:** Режим Mode 2 (выполнение через изолированные субагенты в отдельных беседах) с гейтом в `new-card.cjs`, запрещающим открытие производственных карточек в деградированном режиме Mode 1; фиксируется в `.state/capabilities.json`. Если хост не поддерживает `worktree`, пробел честно объявляется полем `isolation: { worktree: false, gap: '...' }` в `forma-adapter.cjs`.

### 3. Доставка роли главной сессии (`role-delivery`)
- **Что гарантирует:** Главная сессия работает как `Intent` и получает файлы `intent.md`, `intent-session-start.md` и конструктивный start-gate (`node .forma/i18n/cli.cjs gate [--json] [--root <dir>]`) до первого ответа человеку (`cli.cjs` сам добавляет уведомление о `project/config/RULES.md`).
- **Чем доказывается:** Внедрение через сессионные хуки (`SessionStart`, `PreInvocation` с однократной авто-инъекцией `{ injectSteps: [{ systemMessage }] }`, конфиг-хук `--json`) либо явное объявление дисциплиной в §8 с результатами решающего эксперимента.

### 4. Продолжение вызова (`call-continuation`)
- **Что гарантирует:** Локальные помарки одного и того же вызова `Run` исправляются отправкой письменного уточнения по живому `conversationId` (`send_message`) без истории, а не пересборкой.
- **Чем доказывается:** Механизм отправки сообщений живому вызову; проверка статуса (`manage_subagents list` / `list_agents`) и обязательный переход к пересборке (вариант B) при недоступности вызова.

### 5. Строка расхода (§3, `spend-line`)
- **Что гарантирует:** Каждая строка захода в `## History` несёт токены, cache-read, выходные токены (`O out`), длительность и id вызова (`N tokens (R cache-read), O out, T s, \`<id>\` — <spendTag>: ...`), считанные напрямую из результата вызова платформы, а не из памяти узла. Отсутствующее поле печатается как `unknown`, никогда `0`.
- **Чем доказывается:** Сырой журнал вызовов (`calls.jsonl`), наполняемый хуком `PostInvocation` / плагином хоста, запись через `.forma/scripts/card-subagent-spend.cjs` / `.forma/scripts/subagent-spend.cjs`, форматирование общим модулем `spend-line.cjs`, проверка взаимного паритета 1:1 скриптом `.forma/board/checks/ledger-parity.cjs`.

### 6. Охрана удалений и границ записи (§2, запреты 1, 7, 15, `deletion-guard`)
- **Что гарантирует:** Уничтожение или перемещение охраняемых файлов протокола (`.claude/`, `.agents/`, `.codex/`, `.zcode/`, `.dsh/`, `.qoder/`, `.devtool/`, `.forma/`, `AGENTS.md`, `PROJECT.md`, `GOAL.md`), несанкционированная запись в закон, прямая запись `Run` в карточки/в `done`, правка продукта узлом `Kit`, запись `executor` (алиасы `verifier`, `test-executor`, `extractor`) вне разрешённых папок и утечка значений секретов блокируются платформой. Прямые вызовы агентских CLI (`opencode run`, `claude -p`, `qwen`, `codex`) также блокируются как обход `.forma/scripts/dispatch-node.cjs` (read-only пробы `--version`, `--help`, `models`, `auth` разрешены). Разовая разблокировка возможна только по парольной фразе человека «Отключи сенсорику».
- **Чем доказывается:** Хук `PreToolUse` (через опциональный нативный бинарник `.forma/bin/forma-core guard PreToolUse` либо кроссплатформенный JS-модуль `.forma/rules/guard-delete.cjs` по реестру `.forma/rules/protected-paths.json`) и проверка `PostToolUse` (секреты и чистая зона через `forma-core scrub` или JS-сканеры).

### 7. Протокол доски (§6–7, `board-protocol`)
- **Что гарантирует:** Карточки строго соблюдают пять обязательных полей, виды (`work`/`tooling`/`decision`), синхронизацию `status` и `assignee`, строки этапов `stage` и причин `why` в `## History`, а цикл закрывается атомарно (строка в `## Cycles` файла `GOAL.md` + `assignee: null` на всех карточках цикла сразу с откатом при ошибке).
- **Чем доказывается:** Операции выполняются только через `.forma/board/new-card.cjs`, `.forma/board/card-move.cjs` и атомарный `.forma/board/core-close-cycle.cjs` (с откатом `GOAL.md` байт-в-байт при сбое `card-move.cjs`); проверяется валидатором `node .forma/board/check-board.cjs <card>` или `.forma/bin/forma-core board --json`.

### 8. Отвес Plumb (§2, `plumb`)
- **Что гарантирует:** Независимое измерение нарезки по каталогу ролей с возвратом строгого JSON `{choice, score, noul}` и обязательной очисткой секретов (fail-closed через `.forma/scripts/plumb-scrub.cjs` или `forma-core scrub --mode scrub`).
- **Чем доказывается:** Внешний исполнитель из `project/config/PROJECT.md` (`k:routes.plumb_model`) либо встроенный запасной — самый слабый и дешёвый исполнитель зоны движка — через движко-независимый драйвер `.forma/plumb/plumb-run.cjs`.

### 9. Префлайт и верификация установки (`preflight`)
- **Что гарантирует:** Проводка адаптера движка (хуки, роли, права, возможности) проверяется при установке и обновлении.
- **Чем доказывается:** Запись в `.forma/install-manifest.json`, профиль верификации `verify-profile.cjs` и запуск проверки `node .forma/verify/verify-install.cjs`.

### 10. Напоминание имён (§1, запрет 20, `names-reminder`)
- **Что гарантирует:** В речи к человеку каждый протокольный код (`card-NNN`, `route-N`, `over-N`, `goal-*`, `§N`, `prohibition-N`) сопровождается человеческим именем из резолвера ядра `.forma/i18n/names.cjs` (карточка — по заголовку доски, цель — по `GOAL.md`, маршруты/разделы/запреты — по `keys.json`).
- **Чем доказывается:**
  - Входящий промпт: хук `PreInvocation` / `UserPromptSubmit` (`names-context.cjs`) находит коды в сообщении человека и внедряет блок имён через `systemMessage` / `additionalContext`.
  - Исходящий ответ: хук `PostInvocation` / `Stop` (`stop-names.cjs`) выполняет **URL-safe сканирование** — вырезает fenced-блоки кода (`` ``` ``), цели markdown-ссылок `[label](file://...)` / `[label](https://...)` (оставляя видимый `[label]`) и голые `file://...` URL перед поиском голых кодов, выводя предупреждение в stderr.
  - Оба хука fail-open: при нечитаемом входе, битом JSON или отсутствии резолвера возвращают пустой ответ и завершаются с кодом `0`.

---

## Нативное ускорение (`.forma/bin/forma-core`, опционально)

Адаптеры могут подключать единый Rust-бинарник без внешних зависимостей `.forma/bin/forma-core` (`forma-core.exe` на Windows; исходник: `.forma/protocol/native/forma-core/`), оставляя JS-модули запасным путём. Переменная окружения `FORMA_DISABLE_NATIVE=1` полностью отключает бинарник.

| Подкоманда | Назначение | Выход / коды |
| --- | --- | --- |
| `forma-core guard PreToolUse` | Быстрая защита 6 границ до вызова инструмента (`deletion`, `write-law`, `write-cards`, `run-boundaries` incl. запрет 7 и `executor`/обратные алиасы, `kit-scope`, входящие секреты). События кроме `PreToolUse` сейчас возвращают `{"decision":"allow"}`. | JSON `{"decision":"allow"\|"deny","reason"?}` на stdout, exit `0` |
| `forma-core scrub [--file <p>\|--stdin] [--root <d>] [--mode <secrets\|clean-zone\|scrub\|all>]` | Проверка секретов (запрет 15), чистой зоны (запрет 16, включая `non_ascii_cyrillic` для запрета 19) и fail-closed очистка промпта (запрет 17). | JSON с `clean`, `findings` / `scrubbed`; exit `0` (чисто), `1` (находки/остаток), `2` (ошибка) |
| `forma-core board [--root <d>] [--card <NNN>] [--json]` | Параллельный read-only скан инвариантов доски (`status`, 4 зоны, `route-*`, `goal-*`, дубликаты номеров, `core_queue`). | JSON `{ cards, live, done, core_queue, elapsed_ms, findings }`; exit `0`/`1`/`2` |
| `forma-core index <transcript\|graph> ...` | Инкрементальный индексатор JSONL-транскриптов (по смещению байт) и потоковый поиск по графам (`board`, `central`, `arsenal`, `resources`). | JSON-сводка или совпадения; exit `0`/`1`/`2` |
| `forma-core health [--json]` | Кроссплатформенный мониторинг RAM и Swap (Win32 `GlobalMemoryStatusEx`, `/proc/meminfo`, `sysctl`/`vm_stat`) для `dispatch-node.cjs`, `runner-vitals.cjs`, `test-parallel.cjs` и дашборда. | JSON `{ status: "OK"\|"WARNING"\|"CRITICAL", ... }`; exit `0` (ok/warning/critical), `2` (ошибка) |

---

## Контракт адаптера (`forma-adapter.cjs`)

Движок кладёт папку `.<движок>/` с файлом `forma-adapter.cjs`. Ядро (`.forma/dashboard/lib/engines.cjs`) находит его по имени файла и читает оттуда источники, тег расхода, возможности, роли и таблицу «узел — модель, усилие»; в чужих папках ядро ничего не правит. Каждое поле необязательно; нет поля — `unknown` (или пустой список), не `0` и не догадка. Пути — от корня проекта, через `/`.

| Поле | Тип | Что это | При отсутствии |
| --- | --- | --- | --- |
| `engine` | строка | тег движка, например `claude-code` | `unknown` |
| `id` | строка | имя движка для `check <engine>` | имя папки без точки |
| `spendTag` | строка | метка, с которой открывается описание строки расхода (AGENTS.md §3) | значение `engine` |
| `sources` | объект | где движок держит свой материал (ниже) | соглашение от папки (`sourcesOf`) |
| `capabilities` | объект | `{ subagents, sendMessage, hooks, mcp }`, каждое — булево | режим «деградированный» |
| `isolation` | объект | `{ worktree, gap }` — вторая половина контракта изоляции и честное описание пробела | не заявляется |
| `nodeModels` | объект | `{ Intent, Spec, Kit, Run, Core }`, каждое `{ model, effort }` строками | таблицы нет |
| `writeZones` | список строк | своя папка движка и карточки (`.devtool/features`) | только своя папка |
| `parseUsage(step)` | функция | шаг стенограммы → `{ tokens_in, tokens_out, cache_read, cache_write }`; неизвестное — `null` | расхода по стенограмме нет |
| `rolesDir`, `onDemandRolesDir`, `skillsDir`, `engineRulesFile`, `templateSkills`, `syncScript`, `usageRefresh`, `cost`, `mcpConfigs`, `engineSettings`, `formaRoles`, `structure`, `toolUsage`, `instructionWeight`, `stepsFromCacheRead`, `transcriptsDir`, `findSubagent`, `stepOf`, `mainSessions`, `mainStepOf` | как в шапке `engines.cjs` | данные дашборда, экономики и транскриптов | `unknown` или пусто |

**`sources`** — `rolesDir` (роли узлов), `onDemandRolesDir` (роли «по случаю»), `runRolesDir` (каталог ролей `Run`), `scriptsDir`, `skillsDir`, `testsDir`, `packageManifest` (строки), `mcpConfigs` (список строк). `sourcesOf(adapter)` отдаёт объявленное; адаптер без `sources` получает соглашение: `<папка>/agents`, `/agents/on-demand`, `/agents/run`, `/scripts`, `/skills`, `/tests`, `packageManifest: null`, `mcpConfigs: []`. Объявленный путь соглашением не затирается.

**`capabilities` и режим.** `modeOf(adapter)` отдаёт «полный», если `subagents` равно `true`, иначе «деградированный» (в том числе у адаптера без `capabilities`). Деградированный режим описан в AGENTS.md §2: движок говорит об этом первым, разделяет стадии маркерами и проверяет только по осмотренным фактам.

**Роли и скрипты.** `Kit` создаёт роль в `rolesDir` (и `runRolesDir`) того движка, который её исполняет, — не в папке другого. Единый канон протокольных ролей живёт в `skills/forma/core/agents-canon/` (5 узлов, 5 помощников, 33 `on-demand/*.md`, 25 чистых протокольных `run/*.md`) и раскатывается во все адаптеры через `.forma/verify/gen-adapter-roles.cjs`; продуктовые профили живут в `project/extensions/<template|custom>/<engine>/` (синхронизация `.forma/extensions/extensions.cjs`, доставка скиллов `.forma/verify/skill-delivery.json`, классификация Markdown в `docs-audiences.json`). Движок пишет только в свою папку и в карточки (`writeZones`); расхождение в чужой папке называется фактом, руками не чинится. В промптах и хуках общие рантайм-скрипты вызываются через `.forma/scripts/` (24 скрипта на v0.0.78: `archivist-sync.cjs`, `auto-graphs.cjs`, `broker-preset.cjs` (`--resolve`), `broker-sync.cjs`, `build-engine-graph.cjs`, `build-kit-graphs.cjs`, `card-subagent-spend.cjs`, `cycle-status.cjs`, `dispatch-address.cjs`, `dispatch-node.cjs`, `dispatch-prompt.cjs`, `executor-run.cjs`, `external-model-bridge.cjs`, `graph-query.cjs`, `graph-sanitize.cjs`, `helper-log.cjs`, `lab-home.cjs`, `lease-lock.cjs`, `plumb-scrub.cjs`, `resource-scanner.cjs`, `resources.cjs`, `runner-vitals.cjs`, `subagent-spend.cjs`, `worktree-lane.cjs`) и `.forma/board/` (`core-precollect.cjs`, `slice-batch.cjs`), а не через захардкоженный `.claude/scripts/`.

**Расход.** `parseUsage` отдаёт `tokens_out`. Строка расхода несёт его сегментом `O out` после кэш-чтения и перед секундами: `N tokens (R cache-read), O out, T s, <call id>`. Строка, написанная до появления сегмента, читается как `out unknown` и остаётся как написана.

### Проверка адаптера

```
node .forma/dashboard/lib/engines.cjs check <engine>
```

`<engine>` — `id`, тег `engine` или имя папки. Команда печатает по строке на пункт контракта — `✓ пункт` пройден, `✗ пункт — деталь` не пройден — и последнюю строку `<id>: passed N, failed M`. Пункты: адаптер соответствует объявленной форме; тег расхода есть; каждый объявленный источник существует; в `capabilities` четыре булевых поля; режим; `nodeModels` называет пять узлов; `writeZones` не выходят за папку движка и карточки; `rolesDir` лежит в папке движка; `parseUsage` отдаёт `tokens_out` на шаге с выходными токенами. Код выхода: `0` — всё пройдено, `1` — есть непройденный пункт, `2` — движка нет или неверный вызов. Команда ничего не пишет.

### Минимальный адаптер

Пример на английской странице (`../../en/03-protocol/ENGINE-CONTRACT.md`, «Minimal adapter») — код один для обоих языков.

---

## Зоны движков в этом релизе

Зона — папка с точкой в корне проекта, несущая `forma-adapter.cjs`; ядро находит зоны по этому файлу, поэтому список при появлении нового движка править не нужно.

| Движок | Зона | Состояние |
| --- | --- | --- |
| Claude Code | `.claude/` | готов — эталонный адаптер |
| Gemini (Antigravity) | `.agents/` | готов |
| ZCode | `.zcode/` | готов |
| Qoder | `.qoder/` | спит (`core/engines.json`) |
| Codex | `.codex/` | спит |
| DeepSeek Harness | `.dsh/` | готов |
| OpenCode Harness | `.opencode/` | планируется — гибридный плагин-адаптер (`.opencode/plugins/` + `opencode.json` + SQLite `opencode db`) |

**DeepSeek Harness (id `dsh`).** Хост-нативный движок: хост DSH запускает узел настоящим субагентом (`subagent`, `send_message`, `list_agents`), поэтому `.forma/scripts/dispatch-node.cjs` резолвит модель узла и печатает нативную полезную нагрузку — `{ engine, provider, model, reasoningEffort, prompt, cwd }` — вместо запуска CLI-процесса или вызова внешнего моста. Адаптер честно объявляет `capabilities: { subagents: true, sendMessage: true, hooks: false, mcp: true }`: файловых хуков и зонального конфига MCP у DSH нет (`sources.mcpConfigs: []`), а строку MCP добавляет патч хостового бандла. Работу, которую в другом движке делает хук, делает хостовый бандл `@formamindpro/dsh-forma-mind`, поставляемый как `.dsh/plugins/forma-dashboard/` и устанавливаемый человеком в профиль DSH командой `plugin_manager install_bundle <проект>/.dsh/plugins/forma-dashboard`: он доставляет правила зоны (`dsh-8.md`) и правила проекта, впрыскивает стартовые файлы главной сессии `Intent`, сторожит удаление по `protected-paths.json` и пишет журнал вызовов `.dsh/.ledger/calls.jsonl`. `AGENTS.md` хост читает нативно; корневой обёртки у зоны нет. Запись журнала несёт `time, id, session, turn, step, provider, model, usage` и не несёт длительности, поэтому строка расхода печатает `unknown s` — никогда ноль и никогда оценку. Зона правит `.dsh/**` и карточки; `PROJECT.md` и §8 зоны правятся обычным порядком, а корневой закон (`AGENTS.md`, `CLAUDE.md`, `GOAL.md`) остаётся защищённым от записи.

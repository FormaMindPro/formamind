# Руководство по сборке адаптера движка

Пошаговый инженерный плейбук для разработки нового адаптера движка протокола FormaMind в отдельной сессии. Документ самодостаточен: по нему другой ИИ-агент может пройти путь от разведки хоста до зелёных проверок готовности — без переноса чужих допущений и без правок общего ядра. В Приложении A приведён конкретный чек-лист и готовый стартовый промпт для целевого адаптера **OpenCode Harness** (`.opencode/`).

Для разработчиков протокола и авторов адаптеров; в проекты этот файл не устанавливается. Пути вида `.forma/...` и `.<engine>/...` относятся к установленному проекту, а пути вида `skills/forma/...` и `native/forma-core/...` — к репозиторию протокола.

---

## Архитектурные образцы и граница «ядро / адаптер»

В поставке есть два класса адаптеров:

- **Хук-ориентированный CLI/IDE-адаптер** (`.claude/`, `.agents/`, `.zcode/`): перехватывает события жизненного цикла (`PreToolUse`, `PostToolUse`, `PreInvocation` / `UserPromptSubmit`, `PostInvocation` / `Stop`, `SessionStart`) через внешние команды и JSON на stdin/stdout.
- **Хост-нативный бандл-адаптер** (`.dsh/`): файловых хуков нет; перехват событий, доставку правил и запись журнала вызовов делает плагин-бандл хоста, а узлы запускаются нативными субагентами.

| Ядро — общее, под один движок не правится | Адаптер — свой у каждого движка (`<engine>`) |
| --- | --- |
| `AGENTS.md` (§§1–7 закона) | `.<engine>/rules/<engine>-8.md` (только факты §8 этого движка) |
| `.forma/engines.json` (реестр зон) | `.<engine>/forma-adapter.cjs` (контракт для дашборда и экономики) |
| `.forma/rules/guard-delete.cjs`, `protected-paths.json`, `guard-matrix.json` | `.<engine>/hooks/` (мультиплексор `forma-hook.cjs` и лёгкие обёртки) или хостовый бандл |
| `.forma/bin/forma-core` (опциональный нативный Rust-бинарник) | `.<engine>/agents/` (5 узлов, 5 помощников, `on-demand/`, `run/*.md`) |
| `.forma/scripts/*.cjs` (24 общих рантайм-скрипта, включая `executor-run.cjs`) | `.<engine>/scripts/` (обёртка `gen-roles.cjs`, сбор расхода) |
| `.forma/board/*.cjs` (вкл. `core-precollect.cjs`, `slice-batch.cjs`), `.forma/plumb/plumb-run.cjs`, `.forma/i18n/`, `.forma/verify/gen-adapter-roles.cjs` | `.<engine>/tests/test-<engine>-adapter.cjs` и `.<engine>/verify-profile.cjs` |
| `.forma/dashboard/` (одна математика экономики и UI) | `.<engine>/.ledger/calls.jsonl`, `.<engine>/.state/` (рантайм-состояние) |
| `.forma/skills/` (общие скиллы) | `.<engine>/skills/` (только если хост требует копию в зоне) |

**Жёсткие инварианты на весь процесс:**

- **Зона правок:** адаптер владеет только `.<engine>/` и (через скрипты доски) `.devtool/features/`. Файлы ядра (`.forma/engines.json`, `.forma/rules/guard-matrix.json`, `.forma/install-manifest.json`, `.forma/protocol/bin/forma.cjs`) правятся только в выделенной задаче развития протокола.
- **Запрет 15 (секреты):** никаких значений ключей/токенов в файлах зоны, логах, карточках и промптах; только имена переменных и статус.
- **Запрет 16 (чистая зона):** ноль проектных следов в файлах протокола и адаптера (никаких названий конкретных проектов, рабочих номеров `card-NNN` кроме заглушек `card-001`..`card-009`/`card-099`, реальных дат формата `YYYY-MM-DD`, личных e-mail/доменов и хэшей коммитов). Для примеров допустимы только `example.com`, `example.org`, `example.net`, `example.invalid`.
- **Запрет 19 (ASCII в исполняемом коде):** все `.cjs`, `.js`, `.mjs`, `.sh`, `.ps1`, `.rs` строго в ASCII; кириллица в строковых литералах JS оформляется через `\u`-экранирование.

---

## Фаза 0 — Разведка хоста (`R1–R6`)

Каждое утверждение о новом движке проверяется **живой пробой** в установленной среде, никогда — по аналогии с Claude Code или другим адаптером. Запишите результаты `R1–R6` (команда, сырой вывод, статус) в отчёт до написания §8 и кода.

| ID | Что проверить | Как прощупать | Доказательство «есть» | Если нет / ловушка |
| --- | --- | --- | --- | --- |
| `R1` | Чтение корневых правил `AGENTS.md` | Запустить минимальную сессию с уникальным маркером в `AGENTS.md` без дублей (`CLAUDE.md`, `GEMINI.md` и т.п.). Проверить лимит байт и раскрытие `@path`. | Модель видит маркер из `AGENTS.md` на первом ходе без импорта в §8. | Корневая обёртка движка (`CLAUDE.md` и т.п.) затеняет нативное чтение `AGENTS.md` и создаёт вторую копию — не создавать её. Если хост не читает `AGENTS.md` нативно, подключить через хук/плагин или явно зафиксировать дисциплиной. |
| `R2` | Жизненный цикл хуков / плагина | Проверить схему конфига хуков или API плагин-бандла на событиях: до вызова инструмента (`PreToolUse`), после (`PostToolUse`), перед ответом (`PreInvocation` / `UserPromptSubmit`), после ответа (`PostInvocation` / `Stop`), старт сессии (`SessionStart`). Проверить: (a) JSON на stdin; (b) принимает ли хост plain stdout или только JSON (`{ decision }`, `{ injectSteps }`, `{ hookSpecificOutput }`); (c) fail-open / fail-closed. | Проверочный скрипт с логированием stdin в файл подтверждает срабатывание, а тестовый `{ decision: "deny", reason }` реально блокирует вызов. | Частая ловушка: plain stdout молча игнорируется моделью (требуется строгий JSON вроде `injectSteps` или `additionalContext`). Без файловых хуков стройте хостовый бандл по образцу `.dsh/plugins/forma-dashboard/` и честно ставьте `hooks: false`. |
| `R3` | Нативные субагенты, `send_message`, `worktree` | Проверить инструменты запуска дочернего агента, передачи сообщения живому `conversationId`/`sessionID`, списка агентов и поддержки `git worktree` на параллельных карточках. | Дочерний вызов получает чистый контекст, родитель видит только итог, а повторное сообщение продолжает ту же сессию по id. | Нет изоляции субагентов → деградированный режим (`AGENTS.md` §2, `capabilities.subagents: false`). Нет `worktree` → честно объявить `isolation: { worktree: false, gap: '...' }` в `forma-adapter.cjs`. |
| `R4` | Формат хранения расхода (транскрипт / SQLite) | Найти путь сессий (JSONL, zstd-JSONL, SQLite, export CLI). Снять реальную запись ответа и проверить поля: `input_tokens`, `output_tokens`, `cache_read`, `cache_write`, `duration_s`, id вызова и **входит ли кэш в `input_tokens`**. | На реальном ответе видны точные имена полей; сверено, непересекающиеся ли счётчики (`inputTokens` без кэша) или суммарные (`promptTokenCount` с кэшем). | Отсутствующее поле **всегда** остаётся `null` / `unknown` (например `unknown s`), **никогда** не `0` и не оценка. |
| `R5` | Поверхность MCP и UI-плагина | Проверить, откуда хост читает MCP-серверы (проектный JSON, конфиг плагина, глобальный профиль) и есть ли API для панели/вкладки дашборда. | Тестовый MCP-сервер виден в списке инструментов; определён способ подключения без захардкоженных абсолютных путей в исходниках зоны. | Если MCP задаётся только патчем профиля/бандла, оставьте `sources.mcpConfigs: []` по факту, а `capabilities.mcp` ставьте `true` только при живом вызове. |
| `R6` | Схема frontmatter ролей агентов | Проверить допустимые YAML-ключи профиля (`name`, `description`, `model`, `effort`, `tools`, `skills`), синтаксис списка инструментов и флаг отключения системных правил/проектного контекста для помощников (`omitClaudeMd`, `excludeDefaultComponents` или аналог хоста). | Хост загружает тестовый профиль, применяет модель/инструменты и **не** подмешивает закон `AGENTS.md` помощникам с флагом исключения. | Неизвестные ключи frontmatter могут ломать парсер хоста; несуществующие имена инструментов и плейсхолдеры `mcp__<...>` блокируются `verify-profile.cjs`. |

**Правило безопасности при разведке:** не вызывайте напрямую агентские CLI (`opencode run`, `claude -p`, `qwen`, `codex`) из-под охранного хука `forma-core guard` — они блокируются как обход диспетчера. Для разведки используйте только read-only пробы (`--version`, `--help`, `models`, `auth`), а живые вызовы прогоняйте через `.forma/scripts/dispatch-node.cjs`.

---

## Фаза 1 — Структура зоны и `.<engine>/forma-adapter.cjs`

### 1.1. Рекомендуемое дерево `.<engine>/`

```text
.<engine>/
├── forma-adapter.cjs              # Контракт для ядра (.forma/dashboard/lib/engines.cjs)
├── verify-profile.cjs             # Профиль проверки установки (.forma/verify/verify-install.cjs)
├── rules/
│   └── <engine>-8.md              # Раздел §8: только факты хоста и таблица контрактов 1–10
├── agents/
│   ├── intent.md                  # 5 узлов
│   ├── spec.md
│   ├── kit.md
│   ├── run.md                     # Базовый шаблон, не роль каталога
│   ├── core.md
│   ├── plumb.md                   # 5 помощников (omitClaudeMd / эквивалент)
│   ├── broker.md
│   ├── archivist.md
│   ├── asset-describer.md         # Единый нейтральный описатель ассетов
│   ├── executor.md                # Единый помощник Core/Intent (suite | dossier | graph)
│   ├── on-demand/                 # Слой «по случаю» (33 файла *.md)
│   └── run/                       # Каталог чистых протокольных профилей Run (25 файлов *.md)
├── hooks/                         # Для хук-ориентированных движков
│   ├── forma-hook.cjs             # Единый мультиплексор событий поверх forma-core + JS fallback
│   ├── unlock-delete.cjs          # Перехват парольной фразы разовой разблокировки
│   ├── names-context.cjs          # Контракт 10 (входящий промпт → имена)
│   ├── stop-names.cjs             # Контракт 10 (исходящий ответ → URL-safe скан голых кодов)
│   ├── check-write-safety.cjs     # PostToolUse: секреты (запрет 15) + чистая зона (запрет 16)
│   └── post-invocation.cjs        # Журнал вызовов .ledger/calls.jsonl
├── scripts/
│   ├── gen-roles.cjs              # Генератор/проверка зеркал ролей (--check)
│   └── spend.cjs                  # Чтение последнего расхода в формате строки §3
├── skills/                        # Копия или ссылка на канон .forma/skills/ (если требует хост)
├── tests/
│   └── test-<engine>-adapter.cjs  # Тест формы адаптера, хуков, парсинга расхода, чистой зоны
├── .ledger/
│   └── calls.jsonl                # Фактический журнал вызовов (не коммитится в шаблон)
└── .state/                        # Маркеры start-gate, capabilities.json, логи
```

### 1.2. Поля контракта `forma-adapter.cjs`

Ядро `.forma/dashboard/lib/engines.cjs` автоматически находит любую корневую папку с точкой, содержащую `forma-adapter.cjs`. Все поля необязательны; неизвестное поле считается ошибкой `validateAdapter`; пути — относительные от корня проекта через `/`.

| Поле | Тип | Назначение | При отсутствии |
| --- | --- | --- | --- |
| `engine` | `string` | Тег движка (например `opencode`) | `'unknown'` |
| `id` | `string` | Идентификатор для `engines.cjs check <id>` | имя папки без точки |
| `spendTag` | `string` | Метка движка после тире в строке расхода §3 | значение `engine` |
| `sources` | `object` | `{ rolesDir, onDemandRolesDir, runRolesDir, scriptsDir, skillsDir, testsDir, packageManifest, mcpConfigs[] }` | соглашение `sourcesOf` от папки |
| `capabilities` | `object` | `{ subagents, sendMessage, hooks, mcp }` (все 4 — `boolean`) | режим «деградированный» |
| `isolation` | `object` | `{ worktree: boolean, gap?: string }` (опционально, честное описание пробела) | не заявляется |
| `nodeModels` | `object` | `{ Intent, Spec, Kit, Run, Core }`, каждое `{ model: string, effort: string }` | таблицы нет |
| `writeZones` | `string[]` | Разрешённые зоны записи: своя папка `.<engine>` и `.devtool/features` (плюс пакет из `packageManifest`) | только своя папка |
| `rolesDir`, `onDemandRolesDir`, `engineRulesFile`, `skillsDir` | `string` | Быстрые ссылки на роли, §8 и скиллы для дашборда | не читаются / `'unknown'` |
| `templateSkills` | `string[]` | Список скиллов из шаблона | `'-'` |
| `syncScript` | `string` | Скрипт синхронизации (`--check`) | не запускается |
| `transcriptsDir(root)` | `function` | Абсолютный путь к папке транскриптов или `null` | транскриптов нет |
| `findSubagent(agentId, root)` | `function` | Поиск файла транскрипта субагента → `{ file, mtimeMs, sessionId } \| null` | fallback по раскладке `message.usage` |
| `stepOf(line)` | `function` | Строка транскрипта → `{ usage, requestId, model, timestamp } \| null` | fallback |
| `mainSessions(root)` | `function` | Журналы главных сессий → `[{ id, file }]` | главный журнал не читается |
| `mainStepOf(line, prev)` | `function` | Запись главного журнала → `{ ts, key, usage, toolCalls, human, model }` | главный журнал не читается |
| `parseUsage(step)` | `function` | Шаг/запись → `{ tokens_in, tokens_out, cache_read, cache_write }` (`null` для отсутствующих; `tokens_in` — **без** кэша!) | расхода нет |
| `usageRefresh` | `array` | `[{ script, args, cache }]` — обновление кэша в `.forma/dashboard/.cache/` | не обновляется |
| `cost` | `object` | `{ script, label, currency, ttlMs }` (опционально) | блока стоимости нет |
| `engineSettings(root)` | `function` | `{ present, env, hooks, nodes, skills, mcp, check }` — вкладка «Engine» | `present: false` |
| `formaRoles(root)` | `function` | `{ title, nodes[], runRoles[], runNote, rolesMissing, plugins? }` — вкладка «Forma» | вкладки движка нет |
| `instructionWeight()`, `stepsFromCacheRead(cacheRead, perStep)`, `toolUsage`, `mcpConfigs(root)`, `structure` | `function` / `object` | Оценка веса инструкций, парсер вызовов инструментов, MCP, дерево структуры | `'unknown'` / пусто |

**Внимание к `parseUsage`:** `engines.cjs check <id>` прогоняет пробу с плоским объектом `{ tokens_out: 7, output_tokens: 7, outputTokens: 7, completion_tokens: 7, candidatesTokenCount: 7 }` (и вложенным `{ usage: ... }`) и требует строго `tokens_out === 7`.

### 1.3. Шаблон `.<engine>/forma-adapter.cjs` (чистый ASCII)

```js
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function resolveModule(candidates) {
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function getFormaRolesModule() {
  const p = resolveModule([
    path.resolve(__dirname, '../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/lib/forma-roles.cjs'),
  ]);
  return require(p);
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function transcriptsDir(root = process.cwd()) {
  const localDir = path.join(root, '.myengine', 'transcripts');
  return fs.existsSync(localDir) ? localDir : null;
}

function findSubagent(agentId, root = process.cwd()) {
  const dir = transcriptsDir(root);
  const raw = String(agentId || '');
  if (!dir || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  const cand = path.join(dir, raw + '.jsonl');
  try {
    const st = fs.statSync(cand);
    return st.isFile() ? { file: cand, mtimeMs: st.mtimeMs, sessionId: raw } : null;
  } catch {
    return null;
  }
}

function stepOf(line) {
  if (!line || typeof line !== 'object') return null;
  const u = (line.response && line.response.usage) || line.usage;
  if (!u || typeof u !== 'object') return null;
  return {
    usage: u,
    requestId: line.id || line.requestId || null,
    model: line.model || null,
    timestamp: line.timestamp || line.created_at || null,
  };
}

function parseUsage(step) {
  if (!step || typeof step !== 'object') return null;
  const source = (step.message && step.message.usage) || step.usage || step;
  if (!source || typeof source !== 'object') return null;
  const pick = (keys) => {
    for (const k of keys) {
      const n = asNumber(source[k]);
      if (n != null) return n;
    }
    return null;
  };
  const cacheRead = pick(['cacheReadTokens', 'cache_read_tokens', 'cache_read_input_tokens', 'cache_read']);
  const cacheWrite = pick(['cacheWriteTokens', 'cache_write_tokens', 'cache_creation_input_tokens', 'cache_write']);
  let tokensIn = pick(['inputTokens', 'input_tokens', 'tokens_in']);
  if (tokensIn == null) {
    const total = pick(['promptTokenCount', 'prompt_token_count']);
    if (total != null) tokensIn = Math.max(0, total - (cacheRead || 0) - (cacheWrite || 0));
  }
  const tokensOut = pick(['outputTokens', 'output_tokens', 'tokens_out', 'completion_tokens', 'candidatesTokenCount']);
  if (tokensIn == null && tokensOut == null && cacheRead == null && cacheWrite == null) return null;
  return { tokens_in: tokensIn, tokens_out: tokensOut, cache_read: cacheRead, cache_write: cacheWrite };
}

function engineSettings(root = process.cwd()) {
  const present = fs.existsSync(path.join(root, '.myengine'));
  return {
    present,
    env: {},
    hooks: [],
    nodes: [],
    skills: [],
    mcp: { project: [], user: [], userProject: [] },
    check: { ran: false, ok: present },
  };
}

function formaRoles(root = process.cwd()) {
  const { readMdCatalog } = getFormaRolesModule();
  const cat = readMdCatalog(root, {
    title: 'MyEngine',
    rolesDir: '.myengine/agents',
    mcpFiles: [],
  });
  cat.plugins = null;
  return cat;
}

module.exports = {
  engine: 'myengine',
  id: 'myengine',
  spendTag: 'myengine',
  sources: {
    rolesDir: '.myengine/agents',
    onDemandRolesDir: '.myengine/agents/on-demand',
    runRolesDir: '.myengine/agents/run',
    scriptsDir: '.myengine/scripts',
    skillsDir: '.myengine/skills',
    testsDir: '.myengine/tests',
    packageManifest: '.myengine/package.json',
    mcpConfigs: [],
  },
  capabilities: { subagents: true, sendMessage: true, hooks: true, mcp: false },
  isolation: { worktree: false, gap: 'verify worktree support in Phase 0 R3' },
  nodeModels: {
    Intent: { model: 'provider/model-main', effort: 'medium' },
    Spec: { model: 'provider/model-strong', effort: 'high' },
    Kit: { model: 'provider/model-main', effort: 'high' },
    Run: { model: 'provider/model-fast', effort: 'medium' },
    Core: { model: 'provider/model-strong', effort: 'high' },
  },
  writeZones: ['.myengine', '.devtool/features'],
  engineRulesFile: '.myengine/rules/myengine-8.md',
  transcriptsDir,
  findSubagent,
  stepOf,
  parseUsage,
  usageRefresh: [],
  engineSettings,
  formaRoles,
};
```

### 1.4. Регистрация в 7 точках протокола (в задаче развития протокола)

1. **`.forma/engines.json`** (и источник `skills/forma/core/engines.json`):
   ```json
   {
     "id": "myengine",
     "zone": ".myengine",
     "adapter": "myengine",
     "dormant": false,
     "label": "MyEngine",
     "producers": { "installer": true, "switch": true, "dispatch": true, "presence": true },
     "dispatch": ["myengine"]
   }
   ```
2. **`.forma/rules/guard-matrix.json`** — добавить объект `engines.<id>` с честным статусом по всем 7 функциям (`deletion` [обязательная], `write-law`, `write-cards`, `run-boundaries`, `kit-scope`, `credentials`, `clean-zone`). Допустимые статусы: `platform` (живой хук/гард хоста), `ready` (гард/тест есть, но не подключён в рантайме), `discipline` (держится осознанностью), `absent` (нет), `dormant` (движок спит). Каждая ячейка несёт `evidence: [...]` (и `note`, если не `platform`).
3. **`.forma/install-manifest.json`** — добавить элемент в `engines[]`:
   ```json
   {
     "id": "myengine",
     "profile": ".myengine/verify-profile.cjs",
     "expect": {
       "files": [".myengine/forma-adapter.cjs", ".myengine/rules/myengine-8.md", "..."],
       "mirrorFrom": "core/agents-canon",
       "hooks": true
     }
   }
   ```
4. **`.forma/protocol/bin/forma.cjs`** — добавить функцию `install<Engine>(root)` и ветку в переключателе установки. Список `ENGINE_ROWS` читается автоматически из `skills/forma/core/engines.json` по `producers.installer === true`. Дополнительно в задачах протокола:
   - маршрутизация транспорта в `.forma/protocol/skills/forma/core/scripts/dispatch-node.cjs` (нативный payload или CLI-аргументы);
   - добавление `.<engine>` в `CLEAN_ROOTS` и allowlist точек `inCleanZone` в `clean-zone.cjs`.
5. **`.forma/verify/skill-delivery.json`** — указать режим доставки скиллов `adapters.<id>` (нативное чтение `.forma/skills/` или копия в зону), чтобы проходила проверка `check-skill-delivery.cjs`.
6. **`.forma/extensions/extensions.cjs`** — объявить точный маппинг путей зоны (`rolesDir`, `runRolesDir`, `skillsDir`, `scriptsDir`), чтобы `project/extensions/<template|custom>/<id>/` синхронизировался в реальные каталоги (включая вложенные плагин-зоны вроде `.agents/plugins/forma/agents/run/`).
7. **`docs-audiences.json`** — покрыть глоб-правилами все отслеживаемые `.md`-файлы нового адаптера (`skills/forma/adapters/<id>/**` и канон `skills/forma/core/agents-canon/**/*.md`), иначе `check-doc-audiences.cjs` и `check-release.cjs` упадут.

**Единая генерация ролей:** зарегистрируйте профиль адаптера в `skills/forma/core/verify/gen-adapter-roles.cjs` (`ADAPTER_SPECS.<id>`), чтобы 5 узлов, 5 помощников, 33 `on-demand/*.md` и 25 чистых протокольных `run/*.md` детерминированно собирались из `skills/forma/core/agents-canon/` (подстановка `model`/`effort`, `tools:`, `skills:` vs `uses:`, `omitClaudeMd` и заголовков `# <role> (<Engine>)`). Оставьте `.<engine>/scripts/gen-roles.cjs` тонкой обёрткой над `gen-adapter-roles.cjs`.

---

## Фаза 2 — Закон движка §8 и все 10 контрактов

В `.<engine>/rules/<engine>-8.md` не копируются разделы 1–7 `AGENTS.md`. По **каждому** из 10 контрактов (см. `ENGINE-CONTRACT.md`) явно объявляется статус: **`constructive`** (удерживается платформой, хуком, гардом или независимым журналом) либо **`discipline`** (держится осознанностью узла с приложением факта живой пробы).

| # | Контракт | Что доказывается | Типовая реализация |
| --- | --- | --- | --- |
| 1 | `root-rules` | §§1–7 берутся из одного `AGENTS.md`, без дублей и корневых обёрток | Нативное чтение / `@AGENTS.md`; проверка `sync-engines.cjs --check` |
| 2 | `isolation` | Физическая изоляция `Intent`/`Spec`/`Kit`/`Run`/`Core`, параллельные `git worktree` (ветка от `dev`, явные пути коммита, общая доска через `--root`, сериализованный merge, `.claim-card-NNN`) | Нативные субагенты (Mode 2) + `.state/capabilities.json` (гейт в `new-card.cjs`); честный `isolation.worktree` |
| 3 | `role-delivery` | Главная сессия = `Intent` и получает `intent.md`, `intent-session-start.md` и **конструктивный start-gate** до первого ответа | `SessionStart` или `PreInvocation` с однократной инъекцией `node .forma/i18n/cli.cjs gate --root <root>` (маркер `.<engine>/.state/session-<safeId>.started`, таймаут 3 с, fail-open, `backlog-line` по желанию; `cli.cjs` сам добавляет строку о `project/config/RULES.md`). Для `PreInvocation` на JSON-хостах возвращать `{ injectSteps: [{ systemMessage }] }`, для конфиг-хуков — флаг `--json` (`hookSpecificOutput.additionalContext`). |
| 4 | `call-continuation` | Помарки живого `Run` правятся адресным уточнением без истории (`send_message`), иначе пересборка (вариант B) | Инструмент сообщений + проверка статуса живого вызова (`list_agents` / `manage_subagents list`) |
| 5 | `spend-line` | Каждая строка захода в `## History` несёт `N tokens (R cache-read), O out, T s, \`<id>\` — <spendTag>: ...` из фактов платформы | Сырой журнал `.<engine>/.ledger/calls.jsonl`, `parseUsage`, `card-subagent-spend.cjs`, паритет 1:1 `ledger-parity.cjs` |
| 6 | `deletion-guard` | Блокировка удаления/перемещения охраняемых путей из `.forma/rules/protected-paths.json`; разовая разблокировка фразой «Отключи сенсорику» | `forma-core guard PreToolUse` (или `.forma/rules/guard-delete.cjs`) + `unlock-delete.cjs` (маркер `.forma/.delete-unlock` или `.<engine>/.state/.delete-unlock`, снимаемый на первом разрешённом действии) |
| 7 | `board-protocol` | Пять полей, виды, синхронизация `status`/`assignee`, строки этапов | Только `.forma/board/new-card.cjs`, `card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs` |
| 8 | `plumb` | Независимое измерение роли `{choice, score, noul}` с fail-closed очисткой секретов | Локальный помощник `plumb.md` + внешний `.forma/plumb/plumb-run.cjs <card> --engine <id>` + `.forma/scripts/plumb-scrub.cjs` / `forma-core scrub` |
| 9 | `preflight` | Проводка адаптера проверяема при установке/обновлении | Запись в `.forma/install-manifest.json` + `.<engine>/verify-profile.cjs` + `node .forma/verify/verify-install.cjs` |
| 10 | `names-reminder` | Запрет 20: ни одного голого кода без человеческого имени из `.forma/i18n/names.cjs` | Входящий промпт: `names-context.cjs` (`PreInvocation` / `UserPromptSubmit`) → `{ injectSteps: [{ systemMessage }] }`; исходящий ответ: `stop-names.cjs` (`PostInvocation` / `Stop`) с **URL-safe сканированием**: перед проверкой вырезаются fenced code blocks (`` ``` ``), цели markdown-ссылок `[label](file://...)` / `[label](https://...)` (видимый `[label]` остаётся!) и голые `file://...` URL. Fail-open, exit `0`. |

**Скелет `.<engine>/rules/<engine>-8.md`:**

1. Вступление (только факты этого хоста, ссылки на `AGENTS.md` и `ENGINE-CONTRACT.md`).
2. `Root rules (Contract 1: constructive | discipline)`
3. `Isolation of nodes (Contract 2: constructive | discipline)` — включая `worktree` и переопределение «Действуй сам».
4. `Main session = Intent (Contract 3: constructive | discipline)` — доказательство пробы и start-gate `cli.cjs gate`.
5. `Call continuation (Contract 4: constructive | discipline)`
6. `Spend fields (Contract 5: constructive | discipline)` — путь к транскрипту/БД, `spendTag`, какие поля отсутствуют (`unknown`).
7. `Deletion guard & write boundaries (Contract 6: constructive)` — `forma-hook.cjs` / `forma-core` + маркер разблокировки.
8. `Board protocol (Contract 7: constructive)`
9. `Plumb & helpers (Contract 8: constructive)`
10. `Preflight verification (Contract 9: constructive)`
11. `Names reminder (Contract 10: constructive | discipline)` — `names-context.cjs` + URL-safe `stop-names.cjs`.
12. `Models per node` — таблица `Intent`, `Spec`, `Kit`, `Run`, `Core` (синхронная с `nodeModels` в `forma-adapter.cjs`).
13. `Zone of edits`, `Credentials`, `Verification of this zone`.

---

## Фаза 3 — Роли, помощники и `Executor`

### 3.1. Пять узлов

| Узел | Файл | Особенности в новом адаптере |
| --- | --- | --- |
| `Intent` | `agents/intent.md` | Главная сессия; вызывает остальные узлы; при срабатывании `cli.cjs gate` открывает setup-карточку. |
| `Spec` | `agents/spec.md` | Нарезает цикл; запускает Plumb; не заполняет `## Kit` при результате ниже порога. |
| `Kit` | `agents/kit.md` | Оснастка и создание профилей в `rolesDir`/`runRolesDir` **этого** движка; не правит код продукта (блокируется `forma-core guard`). |
| `Run` | `agents/run.md` | Базовый шаблон, **не** роль каталога; не пишет карточки напрямую и не двигает их в `done`. |
| `Core` | `agents/core.md` | Закрывает карточки цикла **вместе** атомарным вызовом `node .forma/board/core-close-cycle.cjs --goal <label> --verdict <reached\|not-reached> --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] [--root <dir>] [--dry] <card-NNN...>` (дописывает строку в `## Cycles` файла `GOAL.md`, вызывает `card-move.cjs --to core-close` и при ошибке откатывает `GOAL.md` байт-в-байт). Предложения складывает в эпик `balance`; тренд читает из `on-demand/core-balance.md`; прогон тестов, досье и графы делегирует `executor` (приоритет — безмодельный `.forma/scripts/executor-run.cjs`). |

### 3.2. Пять помощников (вне пяти узлов)

У всех помощников — самая слабая/дешёвая модель зоны, минимальные права и флаг исключения системного контекста (`omitClaudeMd: true` или эквивалент хоста из `R6`):

1. **`plumb.md`** — локальный измеритель роли (`read-only`, строгий JSON `{choice, score, noul}`); внешний путь — `node .forma/plumb/plumb-run.cjs <card> --engine <id>` с обязательной fail-closed очисткой секретов (`.forma/scripts/plumb-scrub.cjs` / `forma-core scrub`).
2. **`broker.md`** — инвентаризация ресурсов, проверка доступности и задержек, указание точной ссылки для подключения недостающего ресурса; называет учётные данные только по имени переменной и статусу (запрет 15).
3. **`archivist.md`** — архивация и синхронизация опыта/логов (в паре с `.forma/scripts/archivist-sync.cjs`).
4. **`asset-describer.md`** (или `asset-describer-<engine>.md`) — описание изображений/ассетов в JSON без проектного контекста.
5. **`executor.md`** — единый помощник `Core` и `Intent`, объединяющий прежние `verifier` и `extractor` в 3 режимах (`suite | dossier | graph`, журнал телеметрии `.forma/living/executor-runs.jsonl`):
   - `suite`: приоритет — безмодельный `node .forma/scripts/executor-run.cjs` (`check-board`, `check-ready`, `check-english-code`, `docs-privacy`, `node --test`, `cargo test`) на RAM-диске (`R:\forma-tmp`, `FORMA_TEST_TMP` или `os.tmpdir()`); LLM-агент `executor.md` вызывается только при `failed > 0`. Строгий 14-польный JSON:
     ```json
     { "run_id": null, "ts": "<ISO-8601>", "caller": "Core", "cycle": null, "epic": null, "card": null, "suite": "<name>", "gates": [], "exit_code": 0, "passed": 0, "failed": 0, "duration_ms": 0, "failing_addresses": [], "stdout_tail": "" }
     ```
   - `dossier` (алиас `core-dossier`): сначала читает `.forma/living/core-precheck-<epic>.json`, извлекает подтверждённые `facts` и `gaps`.
   - `graph`: семантическое извлечение сущностей/связей (`graph_delta`, чанки пишутся в `graphify-out/`).
   Запись `executor` (и обратных алиасов `verifier`, `test-executor`, `extractor`) разрешена ТОЛЬКО в `R:/forma-tmp/**`, `project/cards/card-NNN/work/**`, `.forma/living/core-*.json` и `graphify-out/**`; весь отслеживаемый код, `.forma/protocol/**`, `GOAL.md` и `.devtool/features/**` блокируются конструктивно модулем `forma-core guard PreToolUse` и `guard-write-boundaries.cjs`.

### 3.3. Каталог `agents/run/*.md` (25 чистых протокольных профилей) и слой `on-demand/`

Поддерживайте полный паритет с эталонным каталогом чистых протокольных профилей `skills/forma/core/agents-canon/run/` (25 файлов; продуктовые профили живут строго в `project/extensions/<template|custom>/<engine>/agents/run/`, никогда в репозитории протокола):

`run-dashboard-schema.md`, `run-image-series.md`, `run-image.md`, `run-mechanical.md`, `run-protocol-adapters.md`, `run-protocol-anglicize.md`, `run-protocol-audit.md`, `run-protocol-board.md`, `run-protocol-core.md`, `run-protocol-dashboard.md`, `run-protocol-docs.md`, `run-protocol-driver.md`, `run-protocol-engine.md`, `run-protocol-law.md`, `run-protocol-rust.md`, `run-protocol-script.md`, `run-protocol-summary.md`, `run-protocol-testfix.md`, `run-python.md`, `run-resources-registry.md`, `run-schema-markup.md`, `run-script.md`, `run-text.md`, `run-vector.md`, `run-visual-check.md`.

Слой `agents/on-demand/*.md` (33 файла: `card-and-board.md`, `core-balance.md`, `core-diagnosis.md`, `degraded-mode.md`, `intent-session-start.md`, `kit-return.md`, `kit-route4.md`, `route-choice.md`, `spend-line.md` и др.) и 25 `agents/run/*.md` синхронизируйте единым генератором `node .forma/verify/gen-adapter-roles.cjs --check --adapter <id>` (обёртка `.<engine>/scripts/gen-roles.cjs --check`).

### 3.4. Правило путей к скриптам

Во **всех** ролях, хуках и скриптах нового адаптера ссылайтесь на общие рантайм-скрипты через **`.forma/scripts/`** — **никогда** не хардкодьте `.claude/scripts/`!

- `.forma/scripts/` (24 скрипта на v0.0.78: 23 базовых + `executor-run.cjs`): `archivist-sync.cjs`, `auto-graphs.cjs`, `broker-preset.cjs` (`--resolve` / `--check`), `broker-sync.cjs`, `build-engine-graph.cjs`, `build-kit-graphs.cjs`, `card-subagent-spend.cjs`, `cycle-status.cjs`, `dispatch-address.cjs`, `dispatch-node.cjs`, `dispatch-prompt.cjs`, `executor-run.cjs`, `external-model-bridge.cjs`, `graph-query.cjs`, `graph-sanitize.cjs`, `helper-log.cjs`, `lab-home.cjs`, `lease-lock.cjs`, `plumb-scrub.cjs`, `resource-scanner.cjs`, `resources.cjs`, `runner-vitals.cjs`, `subagent-spend.cjs`, `worktree-lane.cjs`.
- `.forma/board/`: `new-card.cjs`, `card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs`, `core-precollect.cjs`, `slice-batch.cjs`, `checks/check-ready.cjs`, `checks/check-english-code.cjs`, `checks/ledger-parity.cjs`.
- `.forma/plumb/plumb-run.cjs`, `.forma/i18n/cli.cjs`, `.forma/i18n/names.cjs`, `.forma/verify/verify-install.cjs`, `.forma/verify/gen-adapter-roles.cjs`, `.forma/verify/skill-delivery.json`, `.forma/extensions/extensions.cjs`.

Исключение только одно: кросс-движковые проверки самого репозитория (`sync-engines.cjs`, `checks/guard-matrix.cjs`, `checks/support/clean-zone.cjs`) исторически запускаются из `.claude/scripts/` как инструменты разработчика протокола, а не рантайм-зависимость адаптера.

---

## Фаза 4 — Конструктивные гарды «из коробки» через `.forma/bin/forma-core`

`.forma/bin/forma-core` (на Windows — `forma-core.exe`) — быстрый Rust-бинарник без внешних зависимостей (исходник: `.forma/protocol/native/forma-core/`). Он переиспользуется любым новым адаптером без переписывания лексера bash/PowerShell, проверок границ и сканеров секретов. Переменная окружения `FORMA_DISABLE_NATIVE=1` отключает бинарник и переводит хук на JS fallback.

### 4.1. Точный контракт подкоманд (stdin/stdout JSON и коды выхода)

| Команда | Вход | Выход (stdout JSON) | Коды выхода |
| --- | --- | --- | --- |
| `forma-core --version` | — | `forma-core 0.1.0` | `0` |
| `forma-core guard <PreToolUse\|PostToolUse\|PreInvocation\|PostInvocation>` | JSON на stdin: `{ workspacePaths?: [root], agent_type\|agentType\|TypeName?, toolCall: { name, args } }` (также понимает `tool_name` + `tool_input`, `toolName` + `toolInput`, `args`, и флаги `sanction`/`sanctioned`). | `{"decision":"allow"}` или `{"decision":"deny","reason":"..."}`. На событиях кроме `PreToolUse` сейчас возвращается `{"decision":"allow"}`. | `0` (fail-open на битом JSON или ошибке чтения stdin) |
| `forma-core scrub [--file <path> \| --stdin] [--root <dir>] [--mode <secrets\|clean-zone\|scrub\|all>]` | Файл или stdin (до 16 МБ). По умолчанию `--mode all`. | `{ mode, file, clean, ... }`:<br>- `secrets`: `findings: [{ kind, line, masked_preview }]`, `skipped_allowed_place?`<br>- `clean-zone`: `findings: [{ kind, line, preview }]` (`card_id`, `email`, `domain`, `non_ascii_cyrillic`)<br>- `scrub`: `scrubbed` (строка или `null` при остатке), `replacements`, `residue_clean`, `residue_reasons`<br>- `all`: `secrets`, `clean_zone`, `findings` (с `category: "secret"\|"clean-zone"`) | `0` — чисто<br>`1` — есть находки/остаток<br>`2` — ошибка CLI/IO |
| `forma-core board [--root <dir>] [--card <NNN>] [--json]` | Корень проекта (по умолчанию `.`). | `{ cards, live, done, core_queue, elapsed_ms, findings: string[] }` | `0` — 0 находок<br>`1` — есть нарушения<br>`2` — ошибка CLI |
| `forma-core index transcript <transcript.jsonl> [--state <offset-state.json>] [--out-ledger <calls.jsonl>]` | Путь к JSONL-транскрипту. | `{ file, prev_offset, new_offset, new_lines, steps_with_usage, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, subagents_found, elapsed_ms }` | `0` — ок<br>`1` — ошибка IO<br>`2` — ошибка CLI |
| `forma-core index graph <query> [--root <dir>] [--graph <board\|central\|arsenal\|resources>] [--limit <N>]` | Поисковая строка (по умолчанию `central`, лимит `50`). | `{ graph, query, matches: [{ id, label, type, path }], elapsed_ms }` | `0` — ок<br>`1` — ошибка IO<br>`2` — ошибка CLI |
| `forma-core health [--json]` | Кроссплатформенная проба RAM и Swap (Win32 `GlobalMemoryStatusEx`, `/proc/meminfo`, `sysctl`/`vm_stat`) для `dispatch-node.cjs`, `runner-vitals.cjs`, `test-parallel.cjs` и дашборда. | `{ status: "OK"\|"WARNING"\|"CRITICAL", ram_total_mb, ram_avail_mb, swap_total_mb, swap_used_mb, ... }` | `0` — ok/warning/critical<br>`2` — ошибка CLI |

**Покрытие матрицы из 7 защит:**

1. `deletion` (`guard PreToolUse`): блокирует разрушительные глаголы shell (`rm`, `rmdir`, `unlink`, `del`, `erase`, `rd`, `ri`, `remove-item`, `mv`, `move`, `mi`, `move-item`, `git clean -fd`, `find ... -delete`, `rm -rf *`) по охраняемым корням (`.claude`, `.agents`, `.codex`, `.zcode`, `.dsh`, `.qoder`, `.devtool`, `.forma`, `manual`, `living`, `vars`) и файлам (`agents.md`, `claude.md`, `project.md`, `goal.md`, `protected-paths.json`, `*-8.md`). Поддерживает разовый маркер разблокировки (`.forma/.delete-unlock`, `.agents/.state/.delete-unlock`, `.claude/hooks/.delete-unlock`, `.zcode/.state/.delete-unlock`), который потребляется только при разрешении вызова.
2. `write-law` (`guard PreToolUse`): блокирует запись в `agents.md`, `claude.md`, `goal.md`, `protected-paths.json` (включая некавыченные перенаправления shell `>`, `>>`, `>|` и вложенные `bash -c` / `pwsh -Command` / `cmd /c`) без `sanction` или маркера разблокировки.
3. `write-cards` (`guard PreToolUse`): запрещает `Run` писать напрямую в `.devtool/features` (только через `new-card.cjs` / `card-move.cjs`) и писать материалы вне `project/cards/card-NNN/`.
4. `run-boundaries` (`guard PreToolUse`): запрещает `Run` переводить карточку в `done` (`--to done` или `status: done`), запрещает `Run` читать `.devtool/features/card-NNN*.md` при наличии чистого задания `project/cards/card-NNN/work/task-clean.md` (запрет 7), ограничивает запись `executor` (алиасы `verifier`, `test-executor`, `extractor`) путями `R:/forma-tmp/**`, `project/cards/card-NNN/work/**`, `.forma/living/core-*.json` и `graphify-out/**`, и блокирует прямые вызовы агентских CLI (`opencode run`, `claude -p`, `qwen`, `codex`) при разрешённых read-only пробах (`--version`, `--help`, `models`, `auth`) и `dispatch-node.cjs`.
5. `kit-scope` (`guard PreToolUse`): запрещает `Kit` править код продукта под `project/` вне служебных папок (`config`, `cards`, `goals`, `experience`, `extensions`, `docs`, `reference`, `brief`).
6. `credentials` (`guard PreToolUse` + `scrub --mode secrets`): сканирует записываемый контент на `sk-or-v1-`, `sk-`, `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`, `AKIA`/`ASIA` и PEM-ключи вне `.env`, `.env.example`, `project/VARS/credentials.md` без печати самого значения.
7. `clean-zone` (`PostToolUse` через `scrub --file <path> --root <dir> --mode all`): проверяет `card_id`, `email`, `domain`, `non_ascii_cyrillic` и секреты после записи файла.

### 4.2. Минимальный клей `forma-hook.cjs` (~15 строк на платформу)

```js
#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const binName = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const event = process.argv[2] || 'PreToolUse';
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  const p = raw.trim() ? JSON.parse(raw) : {};
  const root = (p.workspacePaths && p.workspacePaths[0]) || process.cwd();
  const bin = process.env.FORMA_DISABLE_NATIVE === '1' ? '' : path.join(root, '.forma', 'bin', binName);
  if (event === 'PreToolUse' && bin && fs.existsSync(bin)) {
    const r = spawnSync(bin, ['guard', 'PreToolUse'], { input: raw, encoding: 'utf8', cwd: root, timeout: 5000, windowsHide: true });
    if (!r.error && r.status === 0 && r.stdout.trim()) { process.stdout.write(r.stdout.trim() + '\n'); process.exit(0); }
  }
  const fallback = event === 'PreToolUse' ? { decision: 'allow' } : { injectSteps: [] };
  process.stdout.write(JSON.stringify(fallback) + '\n');
});
```

На базе этого клея (по образцу `.agents/hooks/forma-hook.cjs`) добавьте:
- JS fallback на `.forma/rules/guard-delete.cjs` (fail-closed) и `guard-write-boundaries.cjs` на случай отсутствия бинарника или `FORMA_DISABLE_NATIVE=1`;
- на `PostToolUse`: вызов `forma-core scrub --file <path> --root <root> --mode all` (код `1` по секретам → `exit 2` без печати значения; находки `clean-zone` → предупреждение в stderr);
- на `PreInvocation`: `unlock-delete.cjs`, `names-context.cjs` и однократный вызов `node .forma/i18n/cli.cjs gate --root <root>` (маркер `.<engine>/.state/session-<safeId>.started`, таймаут 3 с);
- на `PostInvocation`: запись в `.<engine>/.ledger/calls.jsonl` и вызов URL-safe `stop-names.cjs`.

---

## Фаза 5 — Верификация и критерий готовности

Прогоните весь чек-лист (временные каталоги и `CARGO_TARGET_DIR` — только в `FORMA_TEST_TMP` / `R:\forma-tmp`):

| Команда | Ожидание |
| --- | --- |
| `node --check .<engine>/forma-adapter.cjs` (и все `.cjs` в `hooks/`, `scripts/`, `tests/`) | exit `0`, синтаксических ошибок нет |
| `node .forma/dashboard/lib/engines.cjs check <id>` | `failed 0`, exit `0` (`parseUsage` возвращает `tokens_out === 7`, `writeZones` в пределах зоны и `.devtool/features`, 4 boolean в `capabilities`, 5 узлов в `nodeModels`, все объявленные `sources` существуют) |
| `node .<engine>/scripts/gen-roles.cjs --check` | exit `0`, все 5 узлов, 5 помощников (incl. `executor`), 25 чистых протокольных `run/*.md` и 33 `on-demand/` в паритете с `core/agents-canon/` |
| `node .<engine>/verify-profile.cjs --check` | exit `0`, 0 находок |
| `node .<engine>/tests/test-<engine>-adapter.cjs` | exit `0` (форма, `parseUsage` с `null` для отсутствующих полей, хуки, fail-open, clean-zone) |
| `node .forma/board/checks/check-english-code.cjs` | exit `0` (весь исполняемый код строго ASCII) |
| `node .claude/scripts/checks/support/clean-zone.cjs .<engine>/...` | `clean-zone: 0 finding(s)`, exit `0` |
| `node .claude/scripts/sync-engines.cjs --check --zones-only` | 0 новых нарушений сверх базовой линии |
| `node .claude/scripts/checks/guard-matrix.cjs` | новая строка `<id>` валидна и честна (без завышения `discipline` до `platform`) |
| `node .forma/verify/verify-install.cjs` (после записи в `.forma/install-manifest.json`) | профиль `<id>` зелёный |
| `.forma/bin/forma-core board --json` (или `node .forma/board/check-board.cjs`) | 0 находок на тестовой доске |

**Адаптер считается готовым, когда:**

1. `engines.cjs check <id>` — `failed 0`;
2. тест соответствия `test-<engine>-adapter.cjs` — зелёный;
3. в `.forma/rules/guard-matrix.json` честно заполнены все 7 ячеек;
4. в `.forma/rules/<engine>-8.md` честно объявлен статус (`constructive` / `discipline`) по всем 10 контрактам;
5. `check-english-code.cjs` и `clean-zone.cjs` — `0` находок;
6. все ссылки в ролях/хуках ведут на `.forma/scripts/`, а не на `.claude/scripts/`;
7. на хосте проведены живые пробы `R1–R6` и сохранены доказательства.

---

## Приложение A — Чертеж адаптера OpenCode Harness (`.opencode/`) и стартовый промпт

### A.1. Проверенные опорные факты CLI OpenCode

Факты, снятые напрямую из `opencode --help` / `opencode <cmd> --help` и маршрутизатора `.forma/scripts/dispatch-node.cjs` (остальное проверяется живой пробой `R1–R6` в новой сессии):

- **Гибридная архитектура плагина:** по перехвату событий OpenCode ближе к DSH, чем к Claude Code. Он объединяет проектный конфиг `opencode.json` и профили `.opencode/agents/*.md`, in-process JS/TS-плагины в **`.opencode/plugins/`** (`tool.execute.before` → `forma-core guard PreToolUse`, `tool.execute.after` → `forma-core scrub --mode all`, `session.*`), CLI-раннер `opencode run` (только через `dispatch-node.cjs`), секцию MCP в `opencode.json` и SQLite-хранилище сессий (`opencode db`). Не копируйте слепо файловые хуки `settings.json` от Claude — встраивайте гарды в `.opencode/plugins/`.
- **Диспетчер уже знает модели `opencode/*` и `opencode-go/*`:** в `dispatch-node.cjs` эти префиксы маршрутизируются на транспорт `cli` с бинарником `opencode` (`run -m <provider/model> --auto <prompt>`); в `.dsh/forma-adapter.cjs` используется конвенция `<provider>/<model>$<effort>`.
- **Прямой вызов `opencode run` из-под хука блокируется `forma-core guard`:** это намеренная защита от обхода `card-move.cjs` и `dispatch-node.cjs`. Разрешены только read-only пробы: `--version`, `--help`, `models`, `auth`.
- **Поверхность CLI для разведки и расхода:**
  - `opencode db [query] --format json|tsv` и `opencode db path` (SQLite-хранилище сессий);
  - `opencode export [sessionID]` (экспорт сессии в JSON);
  - `opencode session list`, `opencode agent list`, `opencode stats [--days N] [--models] [--project]`;
  - `opencode plugin <module>` (плагины), `opencode mcp` (MCP-серверы), `opencode serve`, `opencode acp`.

### A.2. Чек-лист сборки `.opencode/`

- [ ] **Фаза 0 (`R1–R6`):**
  - `R1`: проверить, читает ли OpenCode корневой `AGENTS.md` нативно, каков лимит байт и раскрывает ли `@path`.
  - `R2`: проверить API плагинов OpenCode (`.opencode/plugins/*.ts|js` / `opencode plugin`) — перехват `tool.execute.before`, `tool.execute.after`, `session.*`, и формат блокировки/инъекции.
  - `R3`: проверить нативные субагенты (`.opencode/agents/*.md`, `opencode agent list`), продолжение по `sessionID`, параллельные волны и поддержку `git worktree`.
  - `R4`: через `opencode db` и `opencode export <id>` снять точную схему таблиц/JSON с полями `input_tokens`, `output_tokens`, `cache_read`, `cache_write`, длительности и id вызова; выяснить, непересекающийся ли `input_tokens`. Отсутствующее → `null`/`unknown`.
  - `R5`: проверить секцию MCP в `opencode.json` (`opencode mcp`) и поверхность UI-плагина.
  - `R6`: проверить YAML frontmatter агентов OpenCode (имена полей модели, инструментов, отключение системного контекста для помощников).
- [ ] **Фаза 1:** создать `.opencode/forma-adapter.cjs` (`engine: 'opencode'`, `id: 'opencode'`, `spendTag: 'opencode'`, `nodeModels` на `opencode-go/*`, `writeZones: ['.opencode', '.devtool/features']`, `parseUsage` под реальную схему из `R4`). Подготовить патч регистрации во всех 7 точках: `.forma/engines.json`, `.forma/rules/guard-matrix.json`, `.forma/install-manifest.json`, `.forma/protocol/bin/forma.cjs`, `.forma/verify/skill-delivery.json`, `.forma/extensions/extensions.cjs` и `docs-audiences.json` (плюс `dispatch-node.cjs` при необходимости).
- [ ] **Фаза 2:** написать `.opencode/rules/opencode-8.md` со статусом (`constructive` / `discipline`) по всем 10 контрактам, включая start-gate (`cli.cjs gate`) и Контракт 10 (`names-context` + URL-safe `stop-names`).
- [ ] **Фаза 3:** зарегистрировать `opencode` в `skills/forma/core/verify/gen-adapter-roles.cjs` и сгенерировать `.opencode/agents/` из `core/agents-canon/` (5 узлов с `core-close-cycle.cjs` и эпиком `balance`, 5 помощников включая 14-польный `executor.md` + `plumb.md` / `plumb-run.cjs --engine opencode`, 25 чистых протокольных профилей `run/*.md`, 33 `on-demand/*.md`), все ссылки строго на `.forma/scripts/`. Добавить тонкую обёртку `.opencode/scripts/gen-roles.cjs` и `spend.cjs`.
- [ ] **Фаза 4:** подключить `.forma/bin/forma-core` (`guard PreToolUse` в `tool.execute.before`, `scrub --mode all` в `tool.execute.after`, `health` в `dispatch-node.cjs`) в `.opencode/plugins/` (гибридная архитектура плагина) с JS fallback и `FORMA_DISABLE_NATIVE=1`.
- [ ] **Фаза 5:** написать `.opencode/verify-profile.cjs` и `.opencode/tests/test-opencode-adapter.cjs`; прогнать все проверки Фазы 5.

### A.3. Готовый стартовый промпт для новой сессии OpenCode

Скопируйте блок ниже целиком в свежую сессию OpenCode в корне проекта:

```text
Задача: разработать адаптер движка OpenCode Harness (.opencode/) для протокола FormaMind строго по плейбуку .forma/protocol/docs/ADAPTER.ru.md (зеркало: ADAPTER.md) и спецификации .forma/manual/ru/03-protocol/ENGINE-CONTRACT.md.

Обязательные правила:
1. Сначала прочитай AGENTS.md, project/config/RULES.md (если есть), .forma/protocol/docs/ADAPTER.ru.md, .forma/manual/ru/03-protocol/ENGINE-CONTRACT.md, .dsh/forma-adapter.cjs и .agents/hooks/forma-hook.cjs.
2. Не делай git commit, git push и тегов. Не редактируй .claude/, .agents/, .zcode/, .dsh/, .devtool/features/ напрямую. Все временные тестовые файлы — в FORMA_TEST_TMP / R:\forma-tmp.
3. Запрет 15: никаких значений секретов/ключей в коде, логах и отчётах. Запрет 16: ноль проектных следов (имена продуктов, реальные номера card-NNN, даты, личные домены/e-mail) в файлах адаптера. Запрет 19: весь исполняемый код (.cjs/.js/.mjs/.sh/.ps1) строго в ASCII (кириллица в JS только через \u-экранирование).
4. Не вызывай напрямую `opencode run` (охранный хук блокирует это как обход диспетчера); для разведки используй только read-only пробы (--version, --help, models, auth, db, session list, agent list, mcp, stats), а вызовы — через .forma/scripts/dispatch-node.cjs.

Порядок работы:
- Фаза 0 (разведка R1–R6): живыми пробами проверь чтение AGENTS.md, API хуков/плагина, субагентов/продолжения/worktree, схему SQLite и export для расхода (отсутствующие поля = null/unknown, никогда 0), поверхность MCP, схему YAML frontmatter агентов (включая аналог omitClaudeMd). Выведи таблицу доказательств R1–R6 до написания кода.
- Фаза 1: создай .opencode/forma-adapter.cjs (engine/id/spendTag = 'opencode', nodeModels на opencode-go/*, writeZones: ['.opencode', '.devtool/features'], parseUsage по факту R4) и покажи (но не правь без подтверждения, если вне зоны) точные правки регистрации для всех 7 точек (.forma/engines.json, .forma/rules/guard-matrix.json, .forma/install-manifest.json, .forma/protocol/bin/forma.cjs, .forma/verify/skill-delivery.json, .forma/extensions/extensions.cjs, docs-audiences.json).
- Фаза 2: создай .opencode/rules/opencode-8.md с честной декларацией constructive / discipline по всем 10 контрактам (включая Контракт 3 start-gate через .forma/i18n/cli.cjs gate и Контракт 10 names-context + URL-safe stop-names).
- Фаза 3: сгенерируй .opencode/agents/ из core/agents-canon/ через gen-adapter-roles.cjs (5 узлов с core-close-cycle.cjs и эпиком balance, 5 помощников включая 14-польный executor.md и plumb.md + .forma/plumb/plumb-run.cjs --engine opencode, 25 чистых протокольных профилей run/*.md, 33 on-demand/), обёртку gen-roles.cjs и spend.cjs. Во всех ссылках используй .forma/scripts/, никогда не хардкодь .claude/scripts/.
- Фаза 4: подключи нативные гарды через .forma/bin/forma-core (guard PreToolUse в tool.execute.before + scrub --mode all в tool.execute.after) с JS fallback (FORMA_DISABLE_NATIVE=1) в .opencode/plugins/ (гибридная архитектура с opencode.json и SQLite opencode db).
- Фаза 5: создай .opencode/verify-profile.cjs и .opencode/tests/test-opencode-adapter.cjs. Прогони node --check, engines.cjs check opencode, gen-roles.cjs --check, verify-profile.cjs --check, test-opencode-adapter.cjs, check-english-code.cjs, clean-zone.cjs, sync-engines.cjs --check --zones-only и guard-matrix.cjs.

В финальном ответе верни точные пути созданных/изменённых файлов, таблицу фактов R1–R6, честный статус контрактов 1–10 и сырые итоги всех проверок.
```

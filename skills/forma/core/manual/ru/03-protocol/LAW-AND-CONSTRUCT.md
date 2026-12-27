# Закон, узлы и конструктив (хуки и скрипты)

Детальная карта того, как текстовые правила (`AGENTS.md`, роли узлов и `on-demand`-инструкции) связаны с исполняемым конструктивом (хуками и скриптами проверок), сколько контекста они занимают и как каждый пункт обеспечен кодом.

## Сводка объёма и конструктива

- **Текстовые файлы закона и инструкций:** 42 файлов, 2187 строк, 275598 символов, **~68907 токенов** (оценка `chars / 4`).
- **Уже обеспечено кодом:** `adapters/claude/hooks/` (хуки перехвата), `core/rules/` (охранные модули) и `core/board/checks/` (автопроверки доски и кода).

## 1. Закон (`AGENTS.md` §1–7): разбор по параграфам и запретам

| Раздел / Запрет | Суть требования | Статус | Привязанный скрипт / хук |
| --- | --- | --- | --- |
| §1 Пять пар и brief | Не переписывать `project/brief` после 1-й цели; говорить голосом `Intent` | Конструктив | `hooks/stop-names.cjs`, `guard-brief-freeze.cjs` |
| §2 Маршрут | 10-эпиковые контуры `стадия:исполнитель`; без прямого возврата в `Run` (через Эпик 8 `Plumb` -> Эпик 3 `Kit` или Эпик 6 `Spec`); одобрение 5 полей для сольного/прямого входа `Intent` | Конструктив | `card-move.cjs`, `plumb-run.cjs`, `dispatch-node.cjs`, `guard-route-transition.cjs` |
| §3 Пороги и траты | Пороги `attempts` и `volume` объявлены; траты по факту, не оценкой | Конструктив | `hooks/check-thresholds-gate.sh`, `checks/thresholds-declared.cjs`, `checks/ledger-parity.cjs`, `checks/spend-language.cjs`, `guard-cycle-volume.cjs` |
| §4 Маркер позиции | Первая строка каждого хендоффа — маркер (`holding course` и др.) | Конструктив | проверка 1-й строки в `dispatch-prompt.cjs` |
| §5 Запрет 1 | Подтверждает работу только принимающий узел, не исполнитель | Конструктив | проверка актора в `card-move.cjs` / `guard-run-boundaries.cjs` |
| §5 Запрет 5 | «Чего не хватило» заполняется в `JOURNAL.md` в каждом цикле | Конструктив | gate в `checks/core-closing.cjs` |
| §5 Запрет 7 | `Run` не получает историю своих прошлых провалов | Конструктив | авто-вырезание `## History` в `dispatch-prompt.cjs` |
| §5 Запрет 8 | `GOAL.md` заморожен до подтверждения человеком | Конструктив | `checks/goal-freeze.cjs`, `core/rules/guard-core-cycle.cjs` |
| §5 Запрет 10 | При возврате меняется хотя бы одна из 6 единиц `## Kit` | Конструктив | `kit-diff-gate.cjs` в `card-move.cjs` |
| §5 Запрет 12 | Не чинить чужое (дефект уходит по таблице маршрута) | Конструктив | `guard-kit-scope.cjs` (`PreToolUse`) |
| §5 Запрет 14 | Второй одинаковый диагноз подряд — стоп, человек | Конструктив | `core-repeat-diagnosis.cjs` |
| §5 Запрет 15 | Учётные данные только в `VARS/credentials.md` и `.env` | Конструктив | `hooks/check-credentials.sh`, `checks/credentials-zone.cjs` |
| §5 Запрет 16 | Чистые зоны без следов продукта | Конструктив | `hooks/check-clean-zone.sh`, `scripts/check-release.cjs` |
| §5 Запрет 17 | Санитизация промпта перед внешней моделью | Конструктив | `scripts/plumb-scrub.cjs` |
| §5 Запрет 18–19 | Коммиты протокола на EN; исполняемый код без кириллицы (ASCII) | Конструктив | `scripts/forma-commit.cjs`, `checks/check-english-code.cjs` |
| §5 Запрет 20 | Код в речи к человеку всегда с человеческим именем | Конструктив | `hooks/stop-names.cjs`, `hooks/names-context.cjs`, `checks/names.cjs` |
| §6–7 Карточка и доска | 5 полей, английские ключи, gate `check:`, материалы в `card-NNN/`, синхронизация `status`+`assignee` | Конструктив | `hooks/check-card.sh`, `hooks/check-ready.sh`, `hooks/guard-cards.sh`, `checks/check-ready.cjs`, `checks/key-language.cjs`, `checks/card-materials.cjs`, `card-move.cjs` |

## 2. Таблица всех файлов закона, правил и узлов (строки, токены и ссылки)

| № | Блок | Узел | Файл | Строк | Символов | ~Токенов | Ссылки внутри файла |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| 1 | Закон (§1–7) | Все узлы | `core/AGENTS.md` | 180 | 15874 | ~3969 | `CLAUDE.md`, `ECONOMY.md`, `GOAL.md`, `JOURNAL.md`, `NAMES.md`, `PROJECT.md`, `RULES.md`, `card-and-board.md`, `card-materials.cjs`, `card-move.cjs` (+25) |
| 2 | Правила движка (§8) | Все узлы | `adapters/claude/rules/card-reminders.md` | 9 | 1054 | ~264 | `PROJECT.md` |
| 3 | Правила движка (§8) | Все узлы | `adapters/claude/rules/claude-8.md` | 32 | 9910 | ~2478 | `AGENTS.md`, `CLAUDE.md`, `ECONOMY.md`, `GEMINI.md`, `JOURNAL.md`, `PROJECT.md`, `calls.js`, `card-move.cjs`, `card-session-spend.cjs`, `check-board.cjs` (+32) |
| 4 | Узлы (основные промпты) | asset-describer-haiku | `adapters/claude/agents/asset-describer-haiku.md` | 25 | 1338 | ~335 | — |
| 5 | Узлы (основные промпты) | core | `adapters/claude/agents/core.md` | 125 | 11613 | ~2903 | `AGENTS.md`, `GOAL.md`, `PROJECT.md`, `PROTOCOL.md`, `SETUP.md`, `card-move.cjs`, `citing-schema-to-human.md`, `core-balance.md`, `core-diagnosis.md`, `core-trend.cjs` (+6) |
| 6 | Узлы (основные промпты) | extractor | `adapters/claude/agents/extractor.md` | 16 | 891 | ~223 | — |
| 7 | Узлы (основные промпты) | intent | `adapters/claude/agents/intent.md` | 165 | 22154 | ~5539 | `AGENTS.md`, `GLOSSARY.md`, `GOAL.md`, `LEVERS.md`, `NAMES.md`, `PROJECT.md`, `PROTOCOL.md`, `auto-graphs.sh`, `build-kit-graphs.cjs`, `card-and-board.md` (+29) |
| 8 | Узлы (основные промпты) | kit | `adapters/claude/agents/kit.md` | 259 | 27417 | ~6854 | `-bridge.cjs`, `AGENTS.md`, `CHANGELOG.md`, `CONFIG.md`, `PROJECT.md`, `PROTOCOL.md`, `README.md`, `SETUP.md`, `apply-json-pointer.cjs`, `build-done-cards-graph.cjs` (+38) |
| 9 | Узлы (основные промпты) | plumb | `adapters/claude/agents/plumb.md` | 32 | 2219 | ~555 | — |
| 10 | Узлы (основные промпты) | run | `adapters/claude/agents/run.md` | 117 | 11186 | ~2797 | `AGENTS.md`, `PROJECT.md`, `PROTOCOL.md`, `README.md`, `card-and-board.md`, `card-move.cjs`, `credentials.md`, `degraded-mode.md`, `external-model-bridge.cjs`, `intent-housekeeping.md` (+5) |
| 11 | Узлы (основные промпты) | spec | `adapters/claude/agents/spec.md` | 139 | 15447 | ~3862 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `PROTOCOL.md`, `ROADMAP.md`, `VALUE.md`, `card-and-board.md`, `claude-8.md`, `degraded-mode.md` (+15) |
| 12 | Доп. правила (on-demand) | Общее | `adapters/claude/agents/on-demand/card-and-board.md` | 178 | 21943 | ~5486 | `AGENTS.md`, `CHANGELOG.md`, `ECONOMY.md`, `GLOSSARY.md`, `GOAL.md`, `PROJECT.md`, `ROUTES.md`, `SKILL.md`, `card-move.cjs`, `card-session-spend.cjs` (+19) |
| 13 | Доп. правила (on-demand) | Общее | `adapters/claude/agents/on-demand/citing-schema-to-human.md` | 5 | 926 | ~232 | `AGENTS.md`, `CODEX-8.md`, `PROJECT.md`, `claude-8.md`, `gemini-8.md` |
| 14 | Доп. правила (on-demand) | Core | `adapters/claude/agents/on-demand/core-balance.md` | 34 | 5803 | ~1451 | `AGENTS.md`, `JOURNAL.md`, `PROJECT.md`, `ROADMAP.md`, `ROUTES.md`, `SKILL.md`, `VALUE.md`, `card-and-board.md`, `core-trend.cjs`, `core.md` (+4) |
| 15 | Доп. правила (on-demand) | Core | `adapters/claude/agents/on-demand/core-diagnosis.md` | 29 | 2265 | ~566 | `AGENTS.md`, `PROTOCOL.md`, `core.md` |
| 16 | Доп. правила (on-demand) | Общее | `adapters/claude/agents/on-demand/degraded-mode.md` | 13 | 1382 | ~346 | — |
| 17 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-cycle-closing.md` | 36 | 3844 | ~961 | `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `README.md`, `ROADMAP.md`, `VALUE.md`, `card-move.cjs`, `intent.md`, `kit.md`, `spec-statistics.md` |
| 18 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-demo.md` | 53 | 3939 | ~985 | `AGENTS.md`, `PROJECT.md`, `about.md`, `check-board.cjs`, `cli.cjs`, `first-tasks.md`, `intent-session-start.md`, `intent.md`, `new-card.cjs`, `spend-line.md` (+1) |
| 19 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-documentation.md` | 17 | 2210 | ~553 | `PROJECT.md`, `intent.md` |
| 20 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-emergency.md` | 13 | 2129 | ~532 | `AGENTS.md`, `JOURNAL.md`, `credentials.md`, `intent.md` |
| 21 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-goal-opening.md` | 168 | 29007 | ~7252 | `AGENTS.md`, `CHANGELOG.md`, `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `PROTOCOL.md`, `ROADMAP.md`, `SCHEME.md`, `SETUP.md`, `core.md` (+7) |
| 22 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-housekeeping.md` | 49 | 13512 | ~3378 | `AGENTS.md`, `CHANGELOG.md`, `CODEX-8.md`, `ECONOMY.md`, `GEMINI.md`, `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `SKILL.md`, `claude-8.md` (+13) |
| 23 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-session-start.md` | 42 | 8314 | ~2079 | `AGENTS.md`, `GOAL.md`, `PROJECT.md`, `card-move.cjs`, `check-board.cjs`, `cli.cjs`, `intent-demo.md`, `intent-goal-opening.md`, `intent.md`, `local.js` (+4) |
| 24 | Доп. правила (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-visual-check.md` | 22 | 2146 | ~537 | `PROJECT.md`, `intent.md` |
| 25 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-arsenal.md` | 26 | 2553 | ~638 | `AGENTS.md`, `PROJECT.md`, `kit.md`, `tool-usage.cjs` |
| 26 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-catalog-growth.md` | 16 | 2054 | ~514 | `PROJECT.md`, `kit.md`, `plumb-measure.cjs`, `plumb-run.cjs` |
| 27 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-experience.md` | 7 | 884 | ~221 | `CONFIG.md`, `kit.md` |
| 28 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-graphs.md` | 20 | 2317 | ~579 | `ECONOMY.md`, `ROADMAP.md`, `build-kit-graphs.cjs`, `build-tendons.cjs`, `kit.md`, `spend-line.md` |
| 29 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-limits.md` | 33 | 2398 | ~600 | `SKILL.md`, `kit.md`, `spec-unattainable-value.md` |
| 30 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-project-kitting.md` | 27 | 3199 | ~800 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `KITTING.md`, `SETUP.md`, `credentials.md`, `intent-goal-opening.md`, `interview.md`, `kit-recon.md`, `kit.md` (+2) |
| 31 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-recon.md` | 17 | 3161 | ~790 | `CONFIG.md`, `PROTOCOL.md`, `kit.md` |
| 32 | Доп. правила (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-route8.md` | 7 | 940 | ~235 | `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `kit.md` |
| 33 | Доп. правила (on-demand) | Общее | `adapters/claude/agents/on-demand/route-choice.md` | 110 | 14544 | ~3636 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `ROUTES.md`, `card-subagent-spend.cjs`, `dispatch-address.cjs`, `dispatch-prompt.cjs`, `external-model-bridge.cjs`, `keys.js` (+5) |
| 34 | Доп. правила (on-demand) | Run | `adapters/claude/agents/on-demand/run-entity-demo.md` | 5 | 956 | ~239 | `run.md` |
| 35 | Доп. правила (on-demand) | Run | `adapters/claude/agents/on-demand/run-external-model.md` | 7 | 1395 | ~349 | `ECONOMY.md`, `external-model-bridge.cjs`, `run.md`, `spend-line.md` |
| 36 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-cycle-boundary.md` | 10 | 881 | ~220 | `GOAL.md`, `spec.md` |
| 37 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-route8.md` | 21 | 2114 | ~529 | `AGENTS.md`, `GOAL.md`, `route-choice.md`, `spec.md` |
| 38 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-slicing-details.md` | 47 | 5966 | ~1492 | `AGENTS.md`, `PROJECT.md`, `intent-goal-opening.md`, `kit.md`, `spec.md` |
| 39 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-statistics.md` | 7 | 980 | ~245 | `AGENTS.md`, `GOAL.md`, `VALUE.md`, `intent-cycle-closing.md`, `spec.md`, `tally.cjs` |
| 40 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-trial-pilot.md` | 17 | 2604 | ~651 | `CONFIG.md`, `kit.md`, `spec.md` |
| 41 | Доп. правила (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-unattainable-value.md` | 14 | 1160 | ~290 | `kit-limits.md`, `spec.md` |
| 42 | Доп. правила (on-demand) | Общее | `adapters/claude/agents/on-demand/spend-line.md` | 38 | 10969 | ~2742 | `AGENTS.md`, `ECONOMY.md`, `calls.js`, `card-move.cjs`, `card-session-spend.cjs`, `check-board.cjs`, `claude-economy.cjs`, `kit.md`, `ledger-recorder.cjs`, `session-economy.cjs` (+5) |

## 3. Карта конструктива по узлам (поставленные хуки и скрипты)

| Узел | Что переводим в код | Целевой хук / скрипт |
| --- | --- | --- |
| **Intent** | Заморозка `project/brief/*` после 1-й цели; одобрение 5 полей до сольного (Эпик 9) или прямого `spec:intent` (Эпик 7) старта | `guard-brief-freeze.cjs`, `card-move.cjs` |
| **Spec** | Лимит объёма цикла на эпик; наличие показания `Plumb` (Эпик 8) перед входом в Эпик 7 `Run` | `guard-cycle-volume.cjs`, `dispatch-node.cjs` |
| **Kit** | Полнота 6 единиц `## Kit`; запрет правки продуктового кода; diff комплекта при возврате | `kit-completeness-gate.cjs`, `guard-kit-scope.cjs`, `kit-diff-gate.cjs` |
| **Run** | Запрет менять статус в `done`, править `GOAL.md` и писать мимо `card-NNN/` | `guard-run-boundaries.cjs` (`PreToolUse`) |
| **Core** | Автостоп при повторе диагноза (Запрет 14); проверка «Чего не хватило» в `JOURNAL.md` (Запрет 5) | `core-repeat-diagnosis.cjs`, `checks/core-closing.cjs` |
| **Plumb** | Строгий read-only режим без прав записи на доску и в проект | `dispatch-node.cjs`, `plumb-run.cjs` |

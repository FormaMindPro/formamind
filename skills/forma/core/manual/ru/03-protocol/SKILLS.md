# Скиллы и плагины

Реестр всего, что связано с протоколом «Форма» — по одному разделу на каждый плагин маркетплейса `FormaMindPro/formamind` (`.forma/protocol/.claude-plugin/marketplace.json`), плюс канбан-доска, которая плагином не является. Ядро (`forma`) приносит всё, без чего протокол не работает, одним вызовом. Отделяемых осталось два: шаблон проекта (плагин, выбор человека) и канбан-доска (внешнее расширение редактора, обязательное условие).

**Правило:** новый плагин в маркетплейсе — новый раздел здесь, в тот же заход, которым плагин зарегистрирован. Заносит тот, кто плагин создал.

---

## `forma` (ядро, обязательный)

Сам протокол — пять узлов (Intent/Spec/Kit/Run/Core), правила маршрута, карточки, пороги — **и всё, без чего он не работает: оба варианта интервью, дашборд с графом знаний и скиллы ядра.** Устанавливается один раз в проект как `AGENTS.md` (закон, §1–7) + `.claude/rules/claude-8.md` (§8 Claude Code) + `.claude/agents/` + `.claude/hooks/` (+ параллельно `.agents/rules/gemini-8.md` + `.agents/plugins/forma/` для Google Antigravity):

- **интервью** — терминальный скилл `grilling` и браузерная страница `forma-grill-with-ui` (форк [`jasonku09/grill-with-ui`](https://github.com/jasonku09/grill-with-ui), MIT, интерфейс на русском, доработан под наши форматы); `Intent` выбирает между ними сама — браузер по умолчанию, когда доступен, иначе терминал (`intent-goal-opening.md`, «Эпик»);
- **дашборд** — локальный интерфейс расхода/оснастки узлов (`node .forma/dashboard/serve.js` → `localhost:5050`, живое SSE-обновление при правке карточки) и граф знаний (`graphify`) одной вкладкой того же интерфейса, не отдельным окном. Несёт форкнутую копию стороннего скилла `graphify` (версия на момент форка `0.6.0`) — обновления апстрима подтягиваются вручную, только после проверки на комплектность и совместимость, а не автоматически. Пересборка графа настраивается в `.forma/dashboard/graphify.config.json`: `trigger.mode` (`off` по умолчанию, или `history-accumulation` по накоплению истории) и `executor.channel` (`internal` по умолчанию — через живую сессию, или `external` — через `.claude/scripts/external-model-bridge.cjs`, требует ключа в `.env` и денег);
- **виртуальный диск (`vdisk-setup`)** — скилл ядра для подключения и проверки адаптивного RAM-диска (`R:\forma-tmp` / `/dev/shm/forma-tmp`). Ускоряет тесты, сборку веб-страниц и тяжелые файловые операции в 2–8 раз (в тестах протокола: в 7.5 раз на создании файлов за счёт прямого доступа CPU через IMC к DDR). Предотвращает захламление физического SSD мусором и износ ячеек памяти. Предлагается по принципу JIT с интерактивным выбором человека и мягкой деградацией на `os.tmpdir()`;
- **мастер первого запуска (`project-setup`)** — скилл первичной настройки нового проекта для снятия стартового гейта «СТОП СТАРТА» (`AGENTS.md` §3): пошагово настраивает RAM-диск (`vdisk-setup`), эталонные пороги (объем круга `volume=25`, попыток `attempts=3`), параметры Отвеса (`Plumb`: внешний исполнитель из `project/config/PROJECT.md` либо встроенный запасной — самый слабый и дешёвый исполнитель зоны движка; пороги — в `project/config/PROJECT.md`, лимит 100 вызовов), языковую локализацию проекта (проверка scaffold, перевод для языков кроме `ru`/`en`) и шаг 6 `market-interview` (либо явный `status: skipped` в `project/ops/MARKET.md`);
- **скиллы и роли `Run` маркетингового контура** — встроенные скиллы ядра (`market-interview`, `market-radar`, `feedback-to-goals`, `content-factory`, `video-blueprint`, `ffmpeg-skill`, `manim`, `motion-design`, а также все 9 скиллов HyperFrames Apache-2.0: `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `reverse-any-video`, `style-sampling`, `slideshow`, `media-use`, `remotion-to-hyperframes`, `figma`, `documentary-collage-motion`) в связке с пятью каноническими ролями `Run` (`run-market-scout`, `run-offer-architect`, `run-content-director`, `run-media-producer`, `run-distribution-analyst`) для рыночного интервью, открытой разведки территории под гейтом `acceptance-market`, перевода обратной связи в цели бэклога, режиссуры движения, локального монтажа/раскадровки через FFmpeg, объясняющих диаграмм Manim, композиций HyperFrames (вкл. встроенные SFX), видео-блюпринтов и анализа дистрибуции контента.

Ничего доменного ядро не несёт — общие правила и общий инструмент, одни и те же для любого проекта на этой схеме.

Установка: `claude plugin install forma@forma` → скилл `forma` (`/forma`, или просто «поставь Форму» / «обнови Форму» словами).

Подробности — `.forma/protocol/skills/forma/SKILL.md`.

---

## `forma-wordpress-novamira`

Отделяемый шаблон проекта — разработка WordPress с помощью Novamira MCP (+ Elementor) с Aura/Magnific в комплекте. Два готовых скилла (`novamira-wp-deploy`, `novamira-wp-elementor`) + установщик пустой заготовки `project/config/SITE.md` (архитектурный снимок конкретного сайта — своя для каждого проекта, не переносится общей; продуктовые данные живут в `project/`, не в `.claude/skills/`). Отделяем, потому что шаблон предопределяет опыт работы — маршрут, который проект ещё только учится формировать и передавать; ядро от этого решения не зависит.

Установка: `claude plugin install forma-wordpress-novamira@forma`.

Подробности — `.forma/protocol/templates/forma-wordpress-novamira/README.md`.

---

## Трёхслойная библиотека скиллов (`skills-catalog.json`)

Скиллы протокола и проекта индексируются в `skills-catalog.json` (канонический шаблон в `.forma/templates/skills-catalog.json`, ведётся в Эпике 4 `Describer`) по трём слоям владения:

- **`core`** (`.forma/skills`) — скиллы под управлением протокола, синхронизируемые в адаптеры движков.
- **`project`** (`project/extensions/custom/skills`) — проектные кастомные скиллы, никогда не попадающие в чистые зоны протокола.
- **`harness`** — обнаружение активных плагинов и скиллов хост-среды строго в режиме только чтения (`read-only`); внешние скиллы никогда не копируются в `.forma/skills`.

**Приоритет и защита ядра:** разрешение имён идёт в порядке `project -> core -> harness` с политикой защиты от перекрытия `warn_and_protect_core` (protected-core shadowing guard запрещает слоям `project` и `harness` перекрывать защищённые префиксы ядра: `forma-`, `project-setup`, `human-register`, `acceptance-`, `market-`, `feedback-`, `content-factory`). Проверка и синхронизация выполняются через `node .forma/scripts/catalog-sync.cjs --check` (и `--selftest`).

---

## Канбан-доска (не плагин этого маркетплейса)

Обязательное внешнее условие, не рекомендация: без расширения VS Code Kanban Markdown (`code --install-extension LachyFS.kanban-markdown`) карточки `.devtool/features/` остаются просто папкой `.md`-файлов — дашборду, графу и сверке критериев неоткуда брать данные. Ставится вручную расширением редактора (VS Code или Antigravity), потому что иначе никак — ни один плагин Claude Code не может поставить расширение стороннего редактора. Подробности — `.forma/manual/ru/03-protocol/ZONES.md`, зона 3 «Core — канбан-доска».

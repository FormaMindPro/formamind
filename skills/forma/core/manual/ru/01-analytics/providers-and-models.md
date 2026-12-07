# Подключение API-провайдеров и моделей

Единый принцип проекта: **секреты живут в `.env`**, а **эндпоинты, модели, тарифы и компетенции — в `project/config/models.json`**.

---

## Приоритет выбора моделей по умолчанию

1. **Самая дешёвая модель самого харнеса (по умолчанию):** внутри активного харнеса (`Z-Code`, `Gemini / Antigravity`, `DeepSeek Harness`, `Claude Code`) по умолчанию берётся самая дешёвая подходящая модель с его собственного борта (`nodeModels` / подписка).
2. **OpenRouter (следующий внешний шаг):** если задачи выходят на внешний API-мост или нужна независимая модель, далее используется **OpenRouter** (`openrouter:...`).
3. **Приоритет для Отвеса (`Plumb`) и быстрых решений сейчас — TypeSafe или SubQ:**
   - **TypeSafe AI (`typesafe:jev-latest`):** главный внешний источник для `Plumb` (`api.typesafe.ai/v1/systemone`, ключ `TYPESAFE_API_KEY`, назначен в `project/config/PROJECT.md` → `routes.plumb_model`).
   - **SubQ Snap (`subq:subq-snap-1.3`):** прямой аналог по функционалу для быстрых решений и классификации (`api.subq.ai/v1/`, ключ `SUBQ_API_KEY`).

---

## 1. Где что хранится

| Что | Где | Правило |
| --- | --- | --- |
| API-ключи и приватные URL | `.env` в корне (шаблон — `.env.example`) | Запрет 15: значения никогда не попадают в код, карточки и документацию — только имена переменных |
| Эндпоинты API-провайдеров | `project/config/models.json` → `api_providers` | Читаются автоматически `external-model-bridge.cjs`, `dispatch-node.cjs` и вкладкой **Модели** |
| Перечень моделей, цены и роли | `project/config/models.json` → `models`, `role_bindings`, `task_profiles` | Источник правды для выбора исполнителя и отображения в дашборде |
| Человеческий вид реестра | `project/config/MODELS.md` | Генерируется автоматически (`--sync-view`), вручную не правится |

---

## 2. Как подключить нового API-провайдера (4 шага)

### Шаг 1. Добавить ключ в `.env`
Запишите переменную в `.env` (и её пустое имя в `.env.example`), например:
```env
MYPROVIDER_API_KEY=sk-...
```

### Шаг 2. Прописать эндпоинт в `project/config/models.json` (`api_providers`)
```json
"myprovider": {
  "id": "myprovider",
  "title": "MyProvider API",
  "hostname": "api.example.com",
  "path": "/v1/chat/completions",
  "protocol": "openai-chat",
  "env_key": "MYPROVIDER_API_KEY",
  "prefixes": ["myprovider:", "myprovider/"],
  "default_model": "model-name"
}
```
Также добавьте запись в `engines` (со `status: "active"`) и отметьте `"MYPROVIDER_API_KEY": true` в `registry.resources.env_keys`.

### Шаг 3. Добавить модели в `models`
Укажите адрес, `transport: "bridge"`, `tier` (`light | standard | heavy`), `strengths` (компетенции), `rates` (цена за 1M токенов) и `description`:
```json
{
  "key": "myprovider:model-name @ MyProvider API",
  "address": "myprovider:model-name",
  "engine": "myprovider",
  "plan": "MyProvider API",
  "transport": "bridge",
  "kind": "code",
  "tier": "standard",
  "strengths": "code, reasoning, low-cost",
  "price_class": "external",
  "rates": { "input": 0.1, "cache": 0, "output": 0.5 },
  "levels": "unknown",
  "limits": "ключ MYPROVIDER_API_KEY (.env, пр. 15); без доступа к локальной среде",
  "description": "Короткое описание назначения модели.",
  "status": "available",
  "status_date": "YYYY-MM-DD",
  "source": "ручная регистрация",
  "candidate": true,
  "reference": false
}
```

### Шаг 4. Синхронизировать и проверить
```bash
node .claude/scripts/model-catalog.cjs --sync-view
node .claude/scripts/model-catalog.cjs --check
node .claude/scripts/model-catalog.cjs --available
```

---

## 3. Универсальные команды проверки

- **Что установлено на машине (CLI-движки и ключи `.env`):**
  ```bash
  node .claude/scripts/engine-presence.cjs --discover
  ```
- **Какие модели готовы к работе прямо сейчас:**
  ```bash
  node .claude/scripts/model-catalog.cjs --available
  ```
- **Тестовый вызов внешней модели через мост (с очисткой секретов):**
  ```bash
  node .claude/scripts/external-model-bridge.cjs --provider openrouter --model deepseek/deepseek-v4-flash --prompt "Привет"
  ```

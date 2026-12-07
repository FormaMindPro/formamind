# SubQ AI (`api.subq.ai`)

**SubQ AI** (документация: https://docs.subq.ai/) — внешний API-провайдер с двумя специализированными линейками моделей: длинноконтекстной **SubQ Savant** и моделью быстрых решений **SubQ Snap**.

---

## 1. Доступные модели и стоимость

| Модель | Адрес в реестре | Контекст | Тариф (за 1M токенов) | Назначение |
| --- | --- | --- | --- | --- |
| **SubQ Savant 1.4** (`subq-savant-latest`) | `subq:subq-savant-1.4` | до **4 000 000** | **\$0.10** вход · **\$0.01** кэш · **\$0.50** выход | Длинный контекст, reasoning, анализ больших документов и кода, structured outputs, function calling |
| **SubQ Snap 1.3** (`subq-snap-latest`) | `subq:subq-snap-1.3` | **384 000** | **\$0.04** вход · **\$0** выход | Решения System One (yes/no, выбор, оценки с вероятностями) через `/v1/systemone` |

---

## 2. Как подключено в проекте

- **Базовый URL:** `https://api.subq.ai/v1` (OpenAI-совместимый `/v1/chat/completions` и нативный `/v1/systemone`).
- **Переменная ключа:** `SUBQ_API_KEY` в `.env` в корне проекта (по запрету 15 сам ключ в код и карточки не попадает).
- **Регистрация в реестре:** секция `api_providers.subq` и строки `subq:subq-savant-1.4`, `subq:subq-snap-1.3` в `project/config/models.json`.
- **Отображение на дашборде:** вкладка **Модели** → переключатель **External API (bridge)** и таблица моделей.

---

## 3. Когда выбирать SubQ

- **`opencode/subq-savant-1.4` (сейчас бесплатно в OpenCode) / `subq:subq-savant-1.4`** — приоритетный вариант для систематизации, аудита и пересборки документации целиком (окно до 4M токенов). Перед передачей текстов и публикацией документации обязательно выполняется техническая проверка отсутствия ключей и приватных данных (`node .forma/dashboard/checks/docs-privacy.cjs` и `plumb-scrub.cjs`, запреты 15 и 17).
- **`subq:subq-snap-1.3`** — для дешёвой потоковой классификации, проверок да/нет и скоринга с калиброванными вероятностями (выходные токены не тарифицируются).

---

## 4. Команды проверки

```bash
node .claude/scripts/model-catalog.cjs --available
node .claude/scripts/external-model-bridge.cjs --provider subq --model subq-savant-1.4 --prompt "Кратко опиши задачу"
```

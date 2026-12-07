# Connecting API Providers & Models

Core principle: **secrets live in `.env`**, while **endpoints, models, rates, and competences live in `project/config/models.json`**.

---

## Default Model Selection Priority

1. **Cheapest model of the active harness (default):** within the active harness (`Z-Code`, `Gemini / Antigravity`, `DeepSeek Harness`, `Claude Code`), the cheapest suitable onboard/subscription model (`nodeModels`) is selected by default.
2. **OpenRouter (next external fallback):** when an external API bridge is needed or harness models are unavailable, **OpenRouter** (`openrouter:...`) is used next.
3. **Current priority for Plumb & fast decisions — TypeSafe or SubQ:**
   - **TypeSafe AI (`typesafe:jev-latest`):** primary external source for `Plumb` (`api.typesafe.ai/v1/systemone`, `TYPESAFE_API_KEY`, configured in `project/config/PROJECT.md` → `routes.plumb_model`).
   - **SubQ Snap (`subq:subq-snap-1.3`):** functional analogue for fast classification and decision scoring (`api.subq.ai/v1/`, `SUBQ_API_KEY`).

---

## 1. Where Things Live

| Item | Location | Rule |
| --- | --- | --- |
| API keys & private URLs | Root `.env` (template: `.env.example`) | Prohibition 15: secret values never enter code, cards, or docs — only variable names |
| API provider endpoints | `project/config/models.json` → `api_providers` | Read automatically by `external-model-bridge.cjs`, `dispatch-node.cjs`, and the **Models** tab |
| Model list, rates & roles | `project/config/models.json` → `models`, `role_bindings`, `task_profiles` | Single source of truth for model selection and dashboard display |
| Human view | `project/config/MODELS.md` | Generated automatically (`--sync-view`), never edited by hand |

---

## 2. Adding a New API Provider (4 Steps)

### Step 1. Add the key to `.env`
Add the variable to `.env` (and its empty name to `.env.example`):
```env
MYPROVIDER_API_KEY=sk-...
```

### Step 2. Register the endpoint in `project/config/models.json` (`api_providers`)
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
Also add an entry to `engines` (`status: "active"`) and mark `"MYPROVIDER_API_KEY": true` in `registry.resources.env_keys`.

### Step 3. Add models to `models`
Specify `address`, `transport: "bridge"`, `tier` (`light | standard | heavy`), `strengths`, `rates` (per 1M tokens), and `description`.

### Step 4. Sync and verify
```bash
node .claude/scripts/model-catalog.cjs --sync-view
node .claude/scripts/model-catalog.cjs --check
node .claude/scripts/model-catalog.cjs --available
```

---

## 3. Universal Discovery & Check Commands

- **Discover installed CLI engines & `.env` keys:**
  ```bash
  node .claude/scripts/engine-presence.cjs --discover
  ```
- **List models ready for work right now:**
  ```bash
  node .claude/scripts/model-catalog.cjs --available
  ```
- **Test an external model call (with secret scrubbing):**
  ```bash
  node .claude/scripts/external-model-bridge.cjs --provider openrouter --model deepseek/deepseek-v4-flash --prompt "Hello"
  ```

# SubQ AI (`api.subq.ai`)

**SubQ AI** (docs: https://docs.subq.ai/) is an external API provider offering two specialized model families: long-context **SubQ Savant** and fast System One **SubQ Snap**.

---

## 1. Available Models & Pricing

| Model | Registry address | Context | Rate (per 1M tokens) | Purpose |
| --- | --- | --- | --- | --- |
| **SubQ Savant 1.4** (`subq-savant-latest`) | `subq:subq-savant-1.4` | up to **4,000,000** | **\$0.10** in · **\$0.01** cache · **\$0.50** out | Long-context reasoning, large document & code analysis, structured outputs, function calling |
| **SubQ Snap 1.3** (`subq-snap-latest`) | `subq:subq-snap-1.3` | **384,000** | **\$0.04** in · **\$0** out | System One decisions (yes/no, choice, scoring with probabilities) via `/v1/systemone` |

---

## 2. Project Integration

- **Base URL:** `https://api.subq.ai/v1` (OpenAI-compatible `/v1/chat/completions` and native `/v1/systemone`).
- **Key variable:** `SUBQ_API_KEY` in root `.env` (prohibition 15: secret values never enter code or cards).
- **Registry:** `api_providers.subq`, `subq:subq-savant-1.4`, and `subq:subq-snap-1.3` in `project/config/models.json`.
- **Dashboard:** **Models** tab → **External API (bridge)** filter and model table.

---

## 3. When to Choose SubQ

- **`opencode/subq-savant-1.4` (currently free in OpenCode) / `subq:subq-savant-1.4`** — primary option for full-corpus documentation systematization, audits, and restructuring (up to 4M context). Always run `node .forma/dashboard/checks/docs-privacy.cjs` and `plumb-scrub.cjs` before sending or publishing documentation (prohibitions 15 and 17).
- **`subq:subq-snap-1.3`** — low-cost streaming classification, yes/no checks, and probability scoring (output tokens are free).

---

## 4. Verification Commands

```bash
node .claude/scripts/model-catalog.cjs --available
node .claude/scripts/external-model-bridge.cjs --provider subq --model subq-savant-1.4 --prompt "Summarize task"
```

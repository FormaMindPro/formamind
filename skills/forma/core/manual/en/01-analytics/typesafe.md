# TypeSafe AI — Jev (`api.typesafe.ai`)

**TypeSafe AI** (docs: https://docs.typesafe.ai/introduction) created **Jev**, the first public **System One** model designed for fast, structured, probability-weighted decisions rather than free-form text generation.

---

## 1. Decision Primitives

Jev evaluates a shared **State** (text, JSON, or images) against typed questions:

| Primitive | Purpose | Output |
| --- | --- | --- |
| **Choice** | Pick one option from up to 255 choices | Selected option, full probability distribution, confidence |
| **Noul** | Yes / No boolean check | Calibrated probability that the condition is true |
| **Score** | Ordered rubric scale (2–10 levels) | Level and probability distribution |
| **Box** *(Jev 1.14+)* | Image region detection | Normalized 2D bounding box coordinates and confidence |

---

## 2. Available Models & Pricing

| Model | Registry address | Context | Rate (per 1M tokens) | Notes |
| --- | --- | --- | --- | --- |
| **Jev Latest** (`jev-latest`) | `typesafe:jev-latest` | **64k** per request (32k per question) | **\$0.042** in · **\$0** out | Direct TypeSafe API (`api.typesafe.ai`) |
| **Jev 1.14** (`typesafe/jev-1.14`) | `openrouter:typesafe/jev-1.14` | **64k** per request | **\$0.042** in · **\$0** out | Jev via OpenRouter Decisions API |

**Pay for the State once:** the state is read once per request and all attached questions are evaluated in parallel; output tokens are free.

---

## 3. Project Integration

- **Direct API:** `https://api.typesafe.ai/v1/` (`jev-latest`, `jev-preview`), key `TYPESAFE_API_KEY` in `.env`.
- **Via OpenRouter:** `https://openrouter.ai/api/alpha/decisions` (`openrouter:typesafe/jev-1.14`), key `OPENROUTER_API_KEY` in `.env`.
- **Used by:** external Plumb (`plumb-run.cjs`) for role-fit scoring and `over-2` routing.
- **Registry:** `project/config/models.json` (`api_providers.typesafe`, `typesafe:jev-latest`, `openrouter:typesafe/jev-1.14`).

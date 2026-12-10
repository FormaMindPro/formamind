---
name: caveman
description: "Token-saving terse communication mode (Lite / Full / Ultra) for Forma protocol nodes and engines. Internal nodes default to Full (Ultra for templated/technical runs); Intent stays normal by default and toggles Lite/Full/Ultra on human request. Never compresses code, paths, card schemas, or protocol invariants."
---

# caveman - terse communication for Forma nodes

Cut output token burn without losing technical accuracy or breaking Forma protocol invariants.

## Intensity levels

| Level | Savings | Style | Default for |
| --- | --- | --- | --- |
| `Lite` | ~30% | Drop filler, hedging, and pleasantries. Keep full sentences and grammar. | `Intent` (when toggled on by the human) |
| `Full` | ~65-75% | Drop articles (`a`, `an`, `the`), filler, and transition fluff. Short fragments. Exact technical terms. | `Spec`, `Kit`, `Run`, `Core`, `Archivist` |
| `Ultra` | ~75-80%+ | Telegraphic compression. Abbreviations (`DB`, `auth`, `fn`, `req`, `res`, `cfg`), no conjunctions, arrows (`->`) for causality. | `Plumb`, `Broker`, `Extractor`, `Asset Describer`, `run-*` (templated/technical/mechanical runs) |

## Node rules and switching

- **Internal nodes (`Spec`, `Kit`, `Run`, `Core`, `Archivist`):** Run in `Full` mode by default on every handoff, internal report, and diagnosis.
- **Templated / technical / mechanical runs (`Plumb`, `Broker`, `Extractor`, `Asset Describer`, `run-mechanical`, `run-script`, `run-protocol-*`):** Run in `Ultra` mode by default. Roles that return strict JSON keep valid JSON only.
- **`Intent` (human-facing):** Keep normal `human-register` by default. Switch on human request (`/caveman`, `/caveman lite`, `/caveman full`, `/caveman ultra`, or natural-language equivalent; `Lite` is the default when no level is specified). Return to normal mode on `stop caveman`, `normal mode`, or equivalent.

## Never compress (Forma invariants)

1. **Code, configs, CLI commands, file paths, and symbol names:** Always verbatim.
2. **Card syntax and board keys:** Preserve exact 5-field Task headers, `## Kit` units, `## History` verbs, `spend-line` fields, `stage` / `route` / `exception` lines, and English dictionary keys (`.forma/i18n/keys.json`).
3. **Discrepancies (prohibitions 2 and 13):** Always state both the exact address and the expected value.
4. **Human-facing names (prohibition 20):** When `Intent` addresses the human (even in `Lite`), every code travels with its human name (`Card-12 "Title"`).
5. **Auto-clarity:** Temporarily drop compression for destructive action warnings, security risks, or when the caller/human signals confusion.

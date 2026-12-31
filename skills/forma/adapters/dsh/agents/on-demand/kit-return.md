---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Returns & Environment Limits

Read when handling a failed attempt, a return from `Intent` or `Run`, or a missing skill/tool/access limit.

## Return Classification (A vs. B)

Never return directly to `Run` (`guard-route-transition.cjs`). First classify the failure into one of four causes:

| Cause | Meaning | Action |
| --- | --- | --- |
| `slip` (Option A) | First execution slip on a live `Run` (kit & task are sound) | Written correction **A** sent to the same live `Run` (counts as an attempt) |
| `kit` (Option B) | Missing/wrong role boundary, skill, tool, access, data, or model | Fix the defective `## Kit` unit (prohibition 10: at least one unit changes) in **Epic 3 `Kit`**, pass `role_quality_gate`, re-check via `Plumb` |
| `card` | Ambiguous criterion, bad slicing, missing dependency, or exhausted budget | Return to **Epic 6 `Spec`** with exact address and expected value (prohibition 2/13) |
| `approach` | Repeated diagnosis (2nd identical diagnosis in a row — prohibition 14) or unattainable value | **Stop** and escalate to the human via a decision card in **Epic 9 `Intent`** |

## Attempt Budget Stop

- Every node stops at its own threshold (`AGENTS.md` §3, prohibition 4).
- An exhausted attempt budget reads as a **slicing failure** unless `Core` overturns it; never silently raise the budget (prohibition 3).

## Environment Limits (Missing Skill / Tool / Access)

- **Missing skill or tool:** check whether a local workaround exists within declared permissions and `project/config/RULES.md`. If not, open a `tooling` card (or escalate to **Epic 9 `Intent`** for human access/credentials).
- **Credentials & access:** never copy secret values into cards (prohibition 15). Reference `[[name]]` (`VARS/credentials.md`) or `VARIABLE_NAME` (`.env`) and status (`confirmed` / `unconfirmed`).
- **Unattainable `VARS/` value:** stop and ask the human in **Epic 9 `Intent`** rather than substituting or mocking.

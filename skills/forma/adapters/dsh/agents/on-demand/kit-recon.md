---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Recon on an Unfamiliar Stack

Read this file when investigating an unfamiliar stack **before** slicing — or when creating/extending a `Run` role for a newly discovered stack in **Epic 3 `Kit`**. Shared rules — `.claude/agents/kit.md`.

Under the 10-epic model (`boards.json`), **Epic 3 `Kit` (`protocol`)** is a short gateway that **only creates and extends `Run` roles** (`spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb`). Investigating an unfamiliar stack (plugin, API, integration) before slicing routes as a recon/tooling card via **Epic 6 `Spec` -> Epic 7 `Run`** (or a human decision card in **Epic 9 `Intent`** if human authority is needed); **Epic 3 `Kit`** is invoked via **Epic 8 `Plumb`** only when a new or extended `Run` role profile must be created for that stack. Don't confuse pre-slicing recon with investigating a discrepancy on a return (`kit-return.md`): that one looks at already-observed behavior of real code, this one looks at something never yet tried at all in this project.

**When:** `Intent` at the goal brief, or `Spec` while slicing, has run into a technology (plugin, API, integration) with no verified fact about it — you can't honestly name an attempt budget or a card's boundaries without one. Whoever ran into it opens a recon/tooling card in `backlog` (routed through **Epic 6 `Spec` -> Epic 7 `Run`**, with `Kit` in **Epic 3** only if a new `Run` role is missing).

**Before going into the environment — check the closed-card knowledge first, if the graph exists** (the `board` graph, `.forma/living/graphs/board/`: closed cards with status `done`). A hit there is a verified fact from a prior cycle, same standing as any other contract already in `CONFIG.md` — reuse it, record the same way, skip the fresh investigation below. A miss, an ambiguous result, or no graph built yet — proceed as below; the graph accelerates finding an already-verified fact, it doesn't replace verifying a new one.

**A graph is not documentation, and neither can be made from the other.** The knowledge graphs (`.forma/living/graphs/`) are built over whole cards — intentions, dead ends, overturned decisions and all — and they are for the nodes: they say what the system *knows*. `project/docs/` is for the human and says what the system *delivered*; its only source is the `## Result` zones of closed cards and the live thing itself. Generate documentation out of a graph and it will describe what the system believes rather than what was shipped — in a kit that difference is useful, in documentation it is a falsehood. Documentation is `Intent`'s, epic "2. Project structure"; the graph is yours.

**What you do:** you go into the environment (plugin documentation, theme files, reading code if you have access) and online — for verified facts, not opinion. You don't guess or extrapolate by analogy with a similar known stack: an analogy is exactly the generalization the criterion guards against ("Five pairs," `PROTOCOL.md`). The result isn't a card by itself, but a line in `project/config/CONFIG.md`, "Environment technical contracts" — the same format and place as any other contract recorded there.

**What you don't do:** you don't slice the goal's cards yourself — that stays `Spec`'s job; the fact is needed now, before slicing, not after. You only block cards that depend on the fact; if the whole goal doesn't need it at once, `Spec` slices the rest in parallel, without waiting on you.

Fact found and recorded in `CONFIG.md` — the recon card goes through normal acceptance (`review` -> `done/`), and the goal's blocked cards open through **Epic 6 `Spec`**'s normal slicing.

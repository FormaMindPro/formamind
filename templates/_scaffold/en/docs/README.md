# Project documentation

A knowledge base of what has been done. Its ten sections mirror the ten sections of the Form manual (the same `_toc.json`, the same ten areas of the project's life) — and each goal's write-up lives in the section of the goal's area: a goal `project/goals/goal-NN-<name>/` maps to the area it works in, and articles go into that section's folder. Not by artifact type (architecture/guide/component) — by what this documentation explains.

**Who writes.** `Intent`, epic "2. Project structure" — **after the cycle is closed**, not along the way. Not `Run`: it made the thing, but never addresses the human (`AGENTS.md` §1), and documentation is the Form explaining to the human what it has delivered.

**From what.** From the "Result" zones of closed cards and from the live result — `Intent` looks itself. Not the chronology of execution (that is in the card's history), not a verdict (that is in `GOAL.md`), and not a retelling of the cards: the reader of these pages knows nothing about cards, attempts and nodes and should not.

**Why after closing.** Documentation describes the confirmed, not the intended. A consequence follows that must be planned, not discovered: `Core` closes a cycle's cards together, so the documentation of cycle N is written in cycle N+1, and the last goal needs a finishing cycle.

**The kind is `work`, not `tooling`**, and documentation has its own goals: it is written for the whole project, not for each goal separately. Product goals deliver the product itself and must not deliver documentation — documentation describes what they have already delivered, and therefore comes later.

**Who confirms.** The human. The author does not check themselves (`AGENTS.md` §5, prohibition 1), and the right checker here is the one who was promised.

---

## The ten sections

| Section | Area |
|---|---|
| `01-analytics/` | value and resources of creation: the AI agents and models, why each, where the spend goes |
| `02-structure/` | the documentation base itself: where everything is assembled, the roadmap, the directory map |
| `03-protocol/` | task management: processes, sequences, routes, the competences that form the project |
| `04-resources/` | project resources: references, assets, ideas, prompts |
| `05-balance/` | balance: errors, limits, settings, frames |
| `06-discussion/` | discussion of affairs: tasks, talks, nuances |
| `07-channels/` | the production process: paths, sections, assembly segments |
| `08-competencies/` | competences and audience: experience, sources, who the product is for |
| `09-results/` | goal achievement: the product's final structure, goals, functionality |
| `10-template/` | the project template: this base assembled as the knowledge root for other projects |

Each section carries its own `_toc.json` and grows article by article; the keeping rules — `intent-documentation.md` (`Intent`'s on-demand procedure), manual section 2. A section of a goal-area may also hold the goal's own folder `goal-NN-<name>/` — the same name and number as in `project/goals/` (the carry-over rule, `manual/en/03-protocol/SCHEME.md`, sect. 6).

---

## Connection with the Kanban board (`.devtool/features/`)

Tasks refer to this base's articles by wiki-links, by section: `[[docs/NN-<area>/...]]`.

* **In a task card** — a link to the relevant article of its area's section.
* **In a documentation article** — the final description of the functionality, the decisions taken, links to the affected files.

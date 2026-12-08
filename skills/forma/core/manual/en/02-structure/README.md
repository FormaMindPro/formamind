# 2. Project structure

Card type: `structure` · main goal: `project/goals/goal-structure/GOAL.md`

How the project looks: its items, their order, the roadmap (`ROADMAP.md`). Documentation for the human (`project/docs/`) lives here whole: reading the assembled project shows what the resource was spent on.

| | |
|---|---|
| **Who forms the goal** | `Intent` proposes a structure from the brief, the human supplements and confirms it |
| **Route** | `Intent` holds `in-progress` itself (`route-0`, `route-1`): the documentation is addressed to the human, and `Spec` and `Run` do not address the human (`AGENTS.md` §7) |
| **Who confirms** | only the human — a promise has been given to them |

The documents themselves live in `project/docs/`, not here: the manual explains how this card type is maintained.

## The documentation base: ten sections

`project/docs/` is a ten-part base whose sections mirror the ten sections of the Form manual (the same `_toc.json`, the same ten areas of the project's life). The scaffold ships all ten folders at once, each with its own `_toc.json` (`templates/_scaffold/<lang>/docs/`):

| # | Folder | What it documents |
|---|---|---|
| 1 | `01-analytics/` | value and resources of creation: the AI agents and models in use, why each, where the spend goes |
| 2 | `02-structure/` | the base itself: where everything is assembled, the ten parts' state, the roadmap, the directory map |
| 3 | `03-protocol/` | task management: the processes, sequences and routes, the competences that form the project |
| 4 | `04-resources/` | project resources: references, assets, ideas, prompts — what the project leans on and where it lives |
| 5 | `05-balance/` | errors, limits, settings, frames — what threw the system off and what brought it back |
| 6 | `06-discussion/` | tasks, discussions, nuances: open questions and settled words |
| 7 | `07-channels/` | the production process: paths, sections and assembly segments of the product |
| 8 | `08-competencies/` | experience and roles, the sources that fed them, who the product is for and for whom |
| 9 | `09-results/` | goal achievement: the product's final structure — its goals and functionality as delivered |
| 10 | `10-template/` | documentation assembled into the knowledge base for the next projects: content, video, reels, stories, software |

A section is filled after a cycle closes, from confirmed results and the live product; the order and the keeping rules — `intent-documentation.md` (`Intent`'s on-demand procedure). Section 10 exists so the next project starts from this one, not from a blank page (manual section 10).


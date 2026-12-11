---
name: tool-pruning
description: "Context and tool-surface discipline: load only task-relevant tools, MCP servers and skills in the kit, avoid loading unused tool schemas or repeating full repo scans, reuse project-knowledge and project config micro-facts, and break failure loops early via attempt budgets. Wired into Spec, Kit, Broker and Run."
---

# tool-pruning - the kit carries only what the task uses

Every tool schema, MCP server and skill loaded into a run costs context and attention, whether or not the task touches it. This skill (inspired by TokenEconomizer) keeps the surface minimal: a tool earns its place in the kit by serving a named step of this task, and everything else stays unloaded.

## The earn-its-place rule

For each candidate tool, MCP server or skill, name the step of the task that will use it. No named step - no load. In particular:

- **Load tool schemas on demand.** Do not preload a whole MCP server's schema set for one call; load the server when its step arrives, and prefer the single ability the step needs over the server's full catalogue.
- **Skills follow the same rule.** A skill is named in `## Kit` only when the task's steps invoke its subject; a role's standing `uses:` list is a menu, not a load order.
- **Permissions follow the tools.** A pruned tool's grants go with it - no wildcard shell or browser surface is kitted "in case".

## Reuse before scanning

- **Micro-facts first.** Project knowledge (the `project-knowledge` skill's records) and the config under `project/config/` hold named facts - endpoints, paths, credential names, model bindings. Read the named fact before probing the system for it.
- **No repeated full scans.** A directory listing, a graph build or a registry read performed earlier in the cycle is reused, not re-run; re-scan only the slice the task actually changes.
- **One question, one probe.** When a fact is missing, probe the narrowest source that can answer it (one file, one query, one ability call), not the whole surface.

## Break failure loops early

- **Attempt budgets are the loop-breaker.** Each card carries its budget; a step that fails inside it gets a changed approach, not a louder repetition. The same call with the same input is never the second approach.
- **Name the loop, then stop it.** When a failure repeats, name the address, the expected value and what was already tried, and return through the route with that record - the receiving node re-kits or re-slices, it does not retry blind.
- **Prune on return.** A returned task's new kit drops the tools the failure proved irrelevant and adds only what the diagnosis names; an unchanged kit is not a reassembly.

## Use

`Kit` applies this skill when assembling `## Kit`: every unit names the step it serves, and the pruned remainder is left unloaded by default. `Spec` applies it when slicing: a card whose kit would need the whole surface is a slicing smell and is cut smaller. `Broker` applies it when inventorying resources: report the one that fits the named step, with price class and availability, instead of the whole catalogue. `Run` applies it mid-task: a tool loaded but unused at the half-way point is dropped from the surface, not carried to the end.

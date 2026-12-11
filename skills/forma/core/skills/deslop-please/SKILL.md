---
name: deslop-please
description: "Architectural anti-slop review and linter discipline based on A Philosophy of Software Design and the deterministic-machines/deslop-please patterns (module-cycle, shallow-module, tangle, field-leak), plus redundant wrappers, dead code, excessive comments and over-engineering. Used by Run on code tasks and by Core during cycle review."
---

# deslop-please - deep modules, no architectural slop

Slop is code that passes its tests and still makes the system harder to change: shallow wrappers, cycles, leaked internals, speculative generality. This skill is the review that names it. It follows *A Philosophy of Software Design* (Ousterhout): the measure of a module is depth - a simple interface hiding a substantial implementation - and the lever that protects depth is information hiding.

## Finding catalogue

- **module-cycle** - modules that depend on each other in a ring, so none of them can be understood, tested or replaced alone. Name the ring, then break it at the weakest edge: invert the dependency (pass a callback or a port), extract the shared part into a third module both sides may depend on, or merge the ring into one module if the split was artificial.
- **shallow-module** - a module whose interface is nearly as complex as its implementation: a pass-through wrapper, a getter/setter pair over a public field, a class with one method that forwards. Eliminate the redundant wrapper by inlining it into its caller, or deepen it by moving real logic behind its interface. A wrapper that only renames is pure cost.
- **tangle** - a cluster of small modules so mutually coupled that any change touches all of them (shotgun surgery). Re-cut along the seam the changes actually follow: group what changes together behind one deep module, and let the rest depend on its interface only.
- **field-leak** - internal representation exposed to callers: public mutable fields, returned references to internal collections, callers reaching past the interface to depend on how the data is stored. Hide the representation; expose behaviour through methods. A leaked field makes every internal refactor a breaking change.
- **Dead code** - unreachable branches, unused exports, commented-out blocks kept "just in case", flags nothing sets. Delete it; version control is the archive, not the codebase.
- **Excessive comments** - comments that restate the code, narrate the obvious, or apologise for the design. Keep comments that carry information the code cannot: why a non-obvious choice was made, a constraint from outside the code, a warning. Delete the rest instead of rewriting them.
- **Over-engineering** - speculative generality (hooks, options and layers for needs nobody has), premature abstraction over a single use, configuration surfaces with exactly one value ever set. Build for the use in hand; abstract when the second real use arrives.

## Review workflow

1. **Map before judging.** List the modules in scope with their interfaces and their dependencies. The map is the evidence; a finding without its place on the map is an opinion.
2. **Classify each smell** with the catalogue name above, and state it as address plus expected form: file, module, the observed shape, and the deep-module shape it should take.
3. **Prefer the smallest deepening move.** Inline a shallow wrapper, hide a leaked field behind a method, cut one cycle edge. A review that proposes a rewrite where one deletion suffices has failed its own test.
4. **Re-run the project's checks** after any fix the review applies, and keep the review's findings in the task record so the next reviewer inherits them.

## Use

`Run` applies this review to code it writes or modifies, before handing the work back: the diff is read once through the catalogue, and findings are fixed or named in the result. `Core` applies it at cycle review to the cycle's code as a whole, where a tangle or a shallow layer spanning several tasks becomes visible. Neither use authorises a drive-by refactor outside the assigned task: a finding outside the task's scope is named and returned through the route, not fixed on the spot.

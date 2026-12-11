---
name: ui-verify
description: "Structured UI verification pattern: verify light and dark themes across desktop, tablet and mobile viewports plus the accessibility and contrast tree, then write a machine-readable report.json inside the card folder for the gate and verdict. Used by Run for visual tasks and by Intent when accepting user-facing work."
---

# ui-verify - verify the interface as a matrix, report as data

A screenshot is an opinion; a verification matrix is evidence. This skill (inspired by the exactness discipline of expo/exact) turns UI checking into a recorded run: every theme against every viewport, the accessibility tree walked, and the outcome written as machine-readable data the gate can judge.

## The verification matrix

For the surface under test, capture and check each combination that the task claims:

- **Themes** - light and dark. Force both color schemes explicitly; never report the theme the machine happened to default to.
- **Viewports** - desktop, tablet and mobile widths. A layout verified at one width is verified at one width.
- **States** - the states the task names: empty, loading, error, populated, focused where interaction matters.

A combination the task does not claim is out of scope and is named as untested in the report, not silently skipped.

## Checks per combination

- **Layout** - no clipped, overlapping or off-screen content; the primary action reachable and visible without scrolling where the design requires it.
- **Accessibility tree** - every interactive element has an accessible role and name; heading order is sane; focus is visible and reaches every control by keyboard; images and icons that carry meaning have text equivalents.
- **Contrast** - text against its background meets a contrast ratio of at least 4.5:1 for normal text and at least 3:1 for large text, in both themes. A failure names the element and both colours.
- **Consistency** - the same element renders the same way in both themes: no hardcoded light-only or dark-only colours leaking across.

## Report form

Write `report.json` inside the task's card folder (`project/cards/card-NNN/`), in this shape:

```json
{
  "subject": "url or screen name under test",
  "matrix": {
    "themes": ["light", "dark"],
    "viewports": ["desktop", "tablet", "mobile"],
    "states": ["populated"]
  },
  "checks": [
    { "name": "contrast", "where": "dark/mobile: header title", "status": "pass", "evidence": "7.2:1" },
    { "name": "accessibility-name", "where": "light/desktop: submit button", "status": "fail", "evidence": "no accessible name found" }
  ],
  "untested": [],
  "summary": { "pass": 1, "fail": 1 }
}
```

Every check carries a name, the matrix cell it ran in, a pass or fail status, and evidence - a measured value or the observed absence, never a bare verdict. The summary counts are derived from the checks, never written by hand.

## Gate and verdict

The machine gate reads `report.json`: a run with any fail status, or with a claimed combination missing from the checks, is red. What the gate cannot decide - whether the failing cell matters, whether an untested combination is acceptable - is left to judgment at acceptance. `Run` produces the report as part of the work; the receiving node judges it. A report written from memory instead of a capture run is not evidence, whatever its shape.

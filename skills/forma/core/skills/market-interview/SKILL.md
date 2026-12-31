---
name: market-interview
description: Mandatory second interview ("Who we sell to & how we reach them") paired with the product interview. Grounded in acceptance-market (five barriers: beauty/image, simplicity/steps, individuality/fit, honesty/proof, naturalness/exit) and runnable via forma-grill-with-ui or terminal grilling. Produces project/ops/MARKET.md, initial market/promotion goals in project/goals/, and an optional market-scan production card for Epic 7 Run (run-market-scout); includes an explicit opt-out rule for purely internal or infrastructure projects.
---

# market-interview — who we sell to and how we reach them

The mandatory **second interview** for every product project in the Forma protocol, paired with the product interview ("what we build"). Grounded in [`acceptance-market`](../acceptance-market/SKILL.md) and runnable through [`forma-grill-with-ui`](../forma-grill-with-ui/SKILL.md) (Market interview preset) or terminal `grilling`.

A product interview clarifies the end-image of what gets built; `market-interview` clarifies who needs it, which barrier they hit first, where they already speak, what honest proof stands before the commit, and how market signals feed back into future product goals.

---

## When to invoke

- During `project-setup` (Step 6) for any user-facing, commercial, or public-facing product project.
- Right after completing a product interview, before opening the first promotion or distribution cycle.
- When repositioning an existing product, entering a new audience segment, or auditing why an offer stalls.
- Whenever the user asks for a "market interview", "promotion interview", or `/forma-grill-with-ui market`.

---

## Skip / Opt-out Rule

`market-interview` is the standard second step for product projects, **never silently omitted**.

For purely internal, technical, or infrastructure projects with no external audience or market offer, the human may explicitly skip it:
1. Confirm the opt-out with the human directly.
2. Write `project/ops/MARKET.md` containing `status: skipped` and a one-line reason (plus date and owner).
3. Do not create market/promotion goals or open a market-scan production card.

A missing `project/ops/MARKET.md` means the second interview has not been addressed yet; `status: skipped` makes the decision explicit and auditable.

---

## Delivery mode

Run the interview using whichever surface fits the session:
- **Browser UI (preferred):** invoke [`forma-grill-with-ui`](../forma-grill-with-ui/SKILL.md) with the **Market interview** preset so the human can review all five rounds, recommendations, and per-question threads in one view.
- **Terminal:** run `grilling` round by round, holding `acceptance-market` guards throughout (meet-not-march, one concrete particular per overdosed or generalized answer, verbatim quotes marked separately from hypotheses).

---

## Five structured interview rounds

Each round maps directly to [`acceptance-market`](../acceptance-market/SKILL.md) layers (five barriers: **beauty/image**, **simplicity/steps**, **individuality/fit**, **honesty/proof**, **naturalness/exit**) and its strict guards (truth before commitment, no manufactured sociality, real reversibility, symmetry).

### Round 1. Audience & dominant stake

Establish who needs the product and which barrier stops them first:
- Who is the primary buyer or user, named concretely (role, context, recurring situation — not a vague demographic)?
- What feeling/stake drives them right now (fear of wasted time/money, fatigue from failed tools, frustration with generic fits, skepticism of hype, relief at a real match)?
- Which of the five `acceptance-market` barriers do they hit first: **beauty** (image), **simplicity** (steps), **individuality** (fit), **honesty** (proof), or **naturalness** (exit)?
- What concrete particulars or verbatim quotes exist already, and which statements are still unverified hypotheses (mark guesses explicitly)?

### Round 2. Territory & listening channels

Locate where the audience already talks and where structured listening should run:
- Where does this audience discuss the problem, compare alternatives, and voice refusals (communities, forums, review sites, Telegram/Discord/Reddit, search queries, video comments, support threads)?
- Which channels should be registered or prioritized in `channels-registry.json` for Epic 7 `Run` (`run-market-scout`) to scan?
- What public, consensual signals matter most (language mining for barrier words, refusal reasons, competitor complaints)?
- Confirm compliance with the `acceptance-market` research guard: no covert scraping, no private spaces, nothing that would fail symmetry if read aloud by the audience.

### Round 3. Offer & proof before commitment

Define real value, transparent terms, and a tested exit before any CTA:
- What concrete outcome does the offer deliver, in plain numbered steps including the step that costs time or effort?
- What are the exact price, binding conditions, and limits — stated up front before the commit button?
- What verifiable proof stands at the honesty barrier (live demo, reproducible benchmark, real case, attributable verbatim — never fabricated urgency or synthetic reviews)?
- What is the **reversible exit** (free start, one-click cancel, data export, refund path), and how will the project walk through and test that exit before promising it?

### Round 4. Content & distribution formats

Match message formats to the barrier they carry and the mood the channel can hold:
- Which formats carry each barrier in acceptance order (`image -> steps -> fit -> proof -> exit`): landing page, short vertical video (reels/shorts/stories), live/interactive demos, deep case studies, comparison breakdowns, documentation?
- Does each chosen channel actually hold the required mood (e.g., an interruption feed can open an image, not carry dense proof; a landing page or case study holds steps, fit, and proof)?
- What is the creative overdose check (`acceptance-market` extremes) for each planned format (avoiding stock-photo dreams, omitted steps, faked personalization, arranged trust, or asserted effortlessness)?

### Round 5. Feedback loop back to product

Close the loop so market contact continuously informs product work:
- How are refusals, objections, comments, refund/exit events, and drop points captured and reviewed?
- Which signals trigger a new product goal or backlog card (e.g., repeated drop at fit -> missing use-case; repeated exit after yes -> oversold promise or product gap)?
- What review cadence connects Epic 7 `Run` market scans and channel metrics back to `Intent` and `Spec`?
- Confirm no dark-pattern KPIs: metrics measure barrier pass-rates and real outcomes of people who stayed, never lowered doubt.

---

## Output artifacts

A completed `market-interview` produces:

1. **`project/ops/MARKET.md`** — canonical market brief containing:
   - `status: active` (or `status: skipped` with one-line reason under the Opt-out Rule);
   - Audience segments cut by dominant stake and first barrier (with hypotheses clearly distinguished from verbatim evidence);
   - Positioning & five-barrier map (`beauty`, `simplicity`, `individuality`, `honesty`, `naturalness`) + guard checks;
   - Territory & listening channels aligned with `channels-registry.json`;
   - Offer hypotheses, price/conditions, proof assets, and tested reversible exit;
   - Content & distribution format map by channel mood;
   - Feedback-to-product loop rules and review cadence.
2. **Initial market/promotion goal(s) in `project/goals/`** — at least one concrete goal card/file (e.g., initial listening scan, landing/offer proof artifact, or first channel test) ready for `Intent` and `Spec`.
3. **Optional market-scan production card in Epic 7 `Run`** — when listening channels are identified and ready to scan, open a production card in Epic 7 `Run` (`run-market-scout` + `market-radar`) referencing `project/ops/MARKET.md` and the target entries in `channels-registry.json` to collect verbatim language and barrier distributions into `project/resources/market/` (Epic 4 `Describer` then indexes the saved files into the resource graph).

---

## Completion check

Before closing the interview:
- `project/ops/MARKET.md` exists and has an explicit `status` (`active` or `skipped` with reason).
- If `active`: all five rounds are answered, every unverified claim is marked as a hypothesis, the exit path is named, and at least one initial market/promotion goal is recorded in `project/goals/`.
- If `forma-grill-with-ui` was used: final brief is written, `finished` is patched, and the summary is returned to the human.

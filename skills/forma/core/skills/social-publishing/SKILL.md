---
name: social-publishing
description: Guarded outbound distribution and scheduled posting workflow across connected social, video, email, and web channels from connectors-catalog.json under acceptance-market pre-publish checks and unified UTM attribution.
---

# social-publishing - guarded scheduled posting and distribution

Publishes approved content packages from `content-factory` to connected outbound channels (`postiz`, `telegram-publishing`, `buffer`, `smmplanner`, `vk-publishing`, `youtube-publishing`, `web-cms-publishing`, `email-campaigns`) without violating `acceptance-market` guards or channel mood fit.

## Workflow

1. **Verify approved package:** confirm the card output contains approved copy, media assets (with Vision QC sign-off if video), barrier tag (`beauty`, `simplicity`, `individuality`, `honesty`, `naturalness`), and completed anti-overdose checklist.
2. **Check channel mood fit (`acceptance-market`):** verify the target channel can hold the message's mood (e.g., short interruption feeds carry `beauty` or `simplicity`, not dense legal/pricing proof).
3. **Attach unified UTM attribution:** build trackable links consistently (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`) aligned with the project's analytics and CRM tagging conventions.
4. **Resolve publishing connector:** check `node .forma/scripts/catalog-sync.cjs --check` to select the active transport (`mcp -> cli -> rest`) for the target channel. If the connector is unconfigured, save a ready-to-post package in the card folder and report the missing env key by name only (Prohibition 15).
5. **Human confirmation before live publish:** unless the project explicitly approved automated scheduling for this campaign, present the final post text, media preview, UTM link, and scheduled timestamp to the human before executing the publish/schedule call.
6. **Log and close the loop:** record published URLs, timestamps, and campaign IDs in the card's `## Result`, then route audience comments, questions, and drop-offs back via `feedback-to-goals`.

## Hard guards

- Never publish directly from unverified drafts or skip the `acceptance-market` overdose and truth-before-commitment checks.
- Never fabricate urgency, countdowns, or synthetic engagement.
- Never embed raw API tokens or credentials in post scripts, logs, or cards.

# QA-1.6.18c report

Agent: Claude
Result: partial

## Checkpoint 1 — provider-settings check fixed (done)
Commit ccd515e51. `provider-settings.mjs` now asserts Provider select, privacy notice and Remove-provider are hidden in local-only mode, enables "Use online AI" through the billing confirm (`online-assistant-spend-confirm`), then asserts Provider select, privacy notice, key field, Remove this provider, Test connection, Refresh models. Output of `hw.ps1 check provider-settings.mjs`: every line PASS, final JSON `"pass": true` (19 results, none failed). Shot: planning/app/shots/provider-settings-mirage-1366x768.png (Read: key field, Save/Remove buttons, Test connection/Refresh models and the local-models panel render cleanly in Mirage at 1366x768).

## Checkpoint 2 — protected-profile AI/search (existing tests, run)
`node --import ./test/ts-hooks.mjs --test test/vectors.test.ts test/search.test.ts test/cloud.test.ts test/ai-settings.test.ts test/embedder.test.ts test/clipEmbed.test.ts` -> `tests 82 / pass 81 / fail 0 / skipped 1` (the skip is the optional real-CLIP-vocabulary test, needs MM_CLIP_DIR). Covers: protected vectors encrypted on disk, wrong key/cut/swapped files refused; vector files not carried by backups/moves; lock clears analyser reports and search cache, nothing written after a lock; cloud send refused when switched off, locked/decoy, or protected visible; no key sent to a different address; Test connection and model list need opt-in; restricted profile cannot download or remove models.

## Checkpoint 3 — partial
`npm run qa:ui` PR matrix ran (report planning/reports/qa-ui-1.6.17.md, 2026-11-20): `Checks: 731 | pass 725 | fail 1 | untested 5 | blocking 1`, Result FAIL.
- HIGH (not AI/search): lint `design-tokens: raw colours` — `src/renderer/src/components/colour/GradeCurvesEditor.tsx` 7, `colour/GradeWheelsEditor.tsx` 3, `VideoScopesPanel.tsx` 13 raw colours (allowed 0). These come from the lane-B 1.6.20 colour work (COLOUR-C1/C2), not from AI settings or search. Out of this task's Owns; follow-up queued.
- MEDIUM untested: login, live, capture, image, documents (not present in this build; pre-existing).
No AI-settings or Search-everything page failed in the matrix. I only Read the one provider-settings shot; I did not Read per-scale/per-theme shots or do a separate keyboard-only walk.

## Checkpoint 4 — not run
qa-engineer review not run: a high finding is open, so `Result: done` is not possible anyway.

## Follow-up
`planning/queue/0500z2d-QA-1.6.18d.md`: fix the design-tokens high, re-run qa:ui, keyboard walk + shot review, qa-engineer.

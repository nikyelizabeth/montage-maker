# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-VAR-UI-manager-review
Release: 1.8.4
Lane: A
Size: medium
Depends: UIREVIEW-VAR-UI-manager
Owns: src/renderer/src/components/Variations*.tsx (+ VariationsDialog.css); src/renderer/src/store/variations.ts (preview/labels glue only); src/shared/commands.ts (variation.* registrations only); src/shared/menuModel.ts (File › Variations entries); src/renderer inspector inherit/override section only; test/variationsUi.test.ts; test/ui/ baselines for touched rows only; planning/app/checks/var-ui-manager.mjs, planning/app/checks/var-ui-conflict.mjs; planning/app/shots/var-*; planning/reports/FIX-VAR-UI-manager-review.md; npm run ui:inventory artifact if regenerated
Must-not-touch: docs/help (lane B); BRANCH-* UI files; VAR-export-recipes export chip files except documented hooks; docs/automation/exposed-commands.json; src/shared/variations/* resolver/model semantics (read only); stable checkout/data; runner scripts; storage/crypto internals; second page/studio selector
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/variationsUi.test.ts; AGENT-PROMPT step 8 set (qaUi, shortcutSnapshot, automation*, uiSecurity*); full npm test before the final commit if CSS/tokens change; harness via planning/hw.ps1

# Goal
Fix the high/medium differences from planning/reports/UIREVIEW-VAR-UI-manager.md (read it first, with the shots it names). This is the ONE fix round (review-loop cap): no new UIREVIEW after it. Leftover low items go to queue-hold as polish.

## Differences to fix
- H1 (high) Conflict row shows the internal id ("Clip h1p0.0"). Show a human label: clip media name + track/panel + start time (e.g. "photo01.png · Main · 0:00.0"). If the clip no longer exists in the master, take the label from the variation's own copy. Never show raw ids.
- M1 (medium) Preview says "Vertical 9:16" but shows 1920×1080 landscape: `previewProject` (store/variations.ts:48-53) drops `canvas` from `resolveVariation`. Decision (Codex decision, safest honest option): if the preview engine can render the resolved canvas through the SAME resolver path export will use, apply it (preview header shows 1080×1920). Otherwise do NOT fake it: show a short honest label next to the switcher/inspector ("Frame 1080×1920 at export") and record that VAR-export-recipes owns the canvas. No second preview path in either case.
- M2 (medium) "Master vs mine" shows no values. Show both sides in each conflict row (e.g. "Master: removed" / "Mine: length 1.5 s"; for modify/modify the changed fields with both values), Keep mine / Take master below.
- M3 (medium) Studio-bar conflict badge is a bare "1": give it a label/tooltip and accessible name ("1 conflict"), and make it open the conflict list (run `variation.resolveConflict`, no new implementation). Use the shared Badge/Button components.
- M4 (medium) Inspector Variation section: replace the two-line paragraph with ONE short honesty line (e.g. "Other sections edit the master"), remove the stray kind label at the end (VariationsHost.tsx:84), put the state badge + Length + Reset to master first, so they are visible without scrolling in the Properties panel at 1366x768 (Advanced layout, as in var-bar-*.png).
- Cheap lows in the same files (do them if they're small): L1 default name equal to the kind label → hide the kind badge when name === kind label; L2 selected/hover row state on manager rows (shared ListRow selected state); L3 fixed dialog width; L4 inner padding of the conflict card.

## Checkpoints
1. H1 + M2 conflict rows (labels + both values) with unit tests in test/variationsUi.test.ts. Done when the tests pass and typecheck is clean.
2. M3 badge + M4 inspector. Done when typecheck is clean and the step-8 UI tests pass.
3. M1 canvas honesty (decision above). Done when the harness asserts the preview header or the honest label matches the variation canvas.
4. Harness: extend var-ui-conflict.mjs to also resolve (Take master, then raise again and Keep mine) and assert the results. Take shots WITHOUT the ⓘ popover open: var-manager-*, var-bar-* (inspector state visible), var-conflict-*, plus var-delete-mirage and var-create-mirage, in all 7 themes at 1366x768. Done when all checks PASS and you have Read the old and new shots of every theme side by side and listed each difference H1/M1–M4 as fixed in the report table (element | before | after | fixed/MISSING-with-reason).
5. Report planning/reports/FIX-VAR-UI-manager-review.md + CODEX-REPORT, STATE, CODEX-LOG line; manager signs off (no new UIREVIEW).

Commit rule: one validated commit per checkpoint, subject ends with `(Claude)`; git add -f for planning/app, planning/reports.

## Manager decisions
- Review-loop cap: this is the only fix round; remaining low polish goes to queue-hold.
- M1: no second preview path; apply the canvas only through the shared resolver, otherwise show an honest label (decision recorded in UIREVIEW report).
- Variations still cover only the main arrangement and only clip length is an own change: known limits, not part of this fix.

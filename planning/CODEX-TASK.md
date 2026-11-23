## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (POST-delivery-wiring cp2 final)
Done: cp1, cp2, cp3, cp4
Next action: none; task done (report planning/reports/POST-delivery-wiring.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: POST-delivery-wiring
Release: 1.8.9
Lane: A
Model: sonnet
Agents: claude,cursor
Size: medium
Overlap-ok: yes
Depends: POST-delivery
Owns: src/shared/music/model.ts (optional `postCueSheet` section field + `setPostCueSheet` op only); src/shared/commands.ts (cue-sheet + DME delivery entries, held); src/main/audioRender.ts + src/shared/audioRender.ts (manifest write hook only); src/renderer/src/components/music/PostCueSheet*.tsx (new); src/renderer/src/components/music/DmeDelivery*.tsx and/or RenderMixDialog delivery extension; test/postCueSheet*.test.ts test/dmeDelivery*.test.ts; docs/MAP.md if regenerated; planning/reports/POST-delivery-wiring.md
Must-not-touch: ADR/Foley/SFX/conform/spectral UI; docs/help (lane B); docs/automation/exposed-commands.json; cdMaster.ts; stable checkout/data; runner scripts
Tests: npm run typecheck; test/postCueSheet.test.ts test/dmeDelivery.test.ts test/dmeRoles.test.ts; test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts

# Goal
Wire the already-committed pure modules `src/shared/music/postCueSheet.ts` and `dmeDelivery.ts` (POST-delivery checkpoints 1-2a) into the app.

# Checkpoints
1. Model: additive optional `postCueSheet` on MusicSection (validated with `parsePostCueSheet`, absent when empty), op `setPostCueSheet` (one undo), like `setPictureChange`. Done when a model test shows round trip + older project resaves unchanged.
2. Cue-sheet panel (shared UI components) behind a Labs flag: list/add/edit cues, optional "from markers", export CSV/text. Protected project: write through the sealed export path only; plain write only when unprotected. Held registry command. Done when a component test + qaUi pass.
3. DME delivery: in the Export mix dialog, DME stems option shows `planDmeDelivery` notes/problems; after the stem job, hash each stem, build and write the manifest (sealed for protected projects; not part of stemsKey/recipeHash). Done when a main-side test shows manifest written next to stems and an unprotected/protected split.
4. Full `npm test` once before the last commit; report + log.

# Manager decisions
- Pure modules, tests and format are already decided and committed; do not redesign them.
- Nothing in exposed-commands.json. Commands stay held.

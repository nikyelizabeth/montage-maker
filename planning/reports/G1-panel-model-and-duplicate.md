# Report

Task: G1-panel-model-and-duplicate · Result: partial (code, tests, plan and commit done; in-app check and Preview-vs-export comparison not run)

## Changes
- `docs/spec/2026-11-03-panel-props-plan.md` (new): inspection summary; where z-order, border, corner radius, shadow and per-panel background live (`ScenePanel` optional fields like `opacity`, background also in `PanelConfig`), defaults (unset = today's look), how each is drawn in Preview (`compositor.ts`) and in the FFmpeg graph (`sceneGraph.ts`, `plainStack` fast path off), migration rule (no version bump, `normalizeLooks` on load, delete-when-default); Duplicate rules.
- `src/shared/montage/panelDuplicate.ts` (new): `duplicatePanel`, `duplicateRefusal`, `duplicateName`.
- `src/shared/oplayer/defs.ts`: new op `panel.duplicate` (undo, assistant, audit through the op layer).
- `src/renderer/src/store/panelStructure.ts`: `duplicatePanelNow`, `duplicateWhy`.
- `PanelMenu.tsx` (Preview/Timeline panel menu, Arrange group), `TimelineView.tsx` (row menu), `PreviewPanels.tsx` (panel card): "Duplicate panel" items.
- `test/panelDuplicate.test.ts` (new, 4 tests), `docs/HANDOFF.md`, `docs/CHECKLIST.md`. The release-notes line for duplicate already exists in `planning/queue/0430-99b-prep-1.6.1.md`.

## Commits
- 1ca5b65 Panels: duplicate panel; panel properties plan

## Checks
- `npm run typecheck`: clean.
- `test/panelDuplicate.test.ts`: 4/4.
- Full `npm test` twice: both runs 1318 tests, 1317 pass, 0 fail, 1 skipped (no flaky test seen).
- `npm run build`: ok.

## Deviations / open questions
- Texts and overlays on the original panel are not copied (documented in the plan); saved random picks and `link` are not copied. Say if texts/overlays should be copied too.
- Panels of inserted scenes can't be duplicated: item disabled with a reason.
- Pixel comparison Preview vs export not done: Duplicate adds no new drawing; planned for G2-G4.

## In-app checks
- none run. The fresh instance showed the first-run wizard; the f5 setup could not open the saved test project, and `start.ps1 -Fresh <project path>` started with an Untitled project. Shots of the attempts: `planning/app/shots/g1-0*.png`. App stopped.

## Manual checks needed
- Right-click a panel > Arrange > Duplicate panel (Preview, Timeline row menu, panel card button): new panel N+1 everywhere, named "<name> copy", one Ctrl+Z removes it. Save, reopen, export: the copy renders like the original.

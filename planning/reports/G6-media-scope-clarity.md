# Report

Task: G6-media-scope-clarity · Result: done

Commit 294cb7c Panels: clear media scope (clip, scene, whole panel). Full copy: see planning/REPORT.md at the time of this commit.

- Scopes: `shared/montage/panelScope.ts`, `store/panelDropScope.ts`, `store/clipEdits.ts` `addToScene`, menu (`PanelMenu.tsx`), card and drop chooser (`PreviewPanels.tsx`), Timeline row drops (`TimelineView.tsx`).
- Checks: typecheck clean; `npm test` twice: 1384 tests, 1383 pass, 0 fail, 1 skipped; build ok; `test/panelScope.test.ts` 6/6; in-app `g6-run.mjs` 8/8 (shots `planning/app/shots/g6-*.png`).
- Deviations: release-notes line already in `planning/queue/0430-99b-prep-1.6.1.md`; the drop now always asks (Shift-insert replaced by "Add to this scene"); the Preview's dragover hint still mentions Shift.
- Manual: real drag onto a Timeline panel row / row label; chooser position near window edges.

Task: G4-per-panel-background · Result: done

## Changes
- `src/shared/montage/panelBackground.ts` (new): `ScenePanel.bg` model (`{color,a?}` or `{media,a?}`), `cleanBg`, `normalizePanelBgs`, `laneBg`, `bgPatch`, `copyPanelBg`, `panelBgItem`.
- `model.ts`, `timeline.ts` (`Lane.bg`), `generate.ts` (lane field), `migrate.ts` (load normaliser): fields and safe defaults (absent = montage background, old files unchanged).
- `oplayer/defs.ts`: ops `panel.setBackground`, `panel.copyBackground`.
- `main/bgSegments.ts`: `planPanelBackground` (panel-sized segment; opacity < 1 via the existing layer-stack job), `BgPiece.w/h`.
- `main/render.ts`: `ScenePlan.pbg`, panel background segment used as the panel's `SlicePad`; own stream (no mirror sharing); plans registered/encoded with the other background pieces; `encodeBgPiece` uses the piece size. `main/graphs.ts`: `plainStack` off for a lane with `bg`.
- `preview/compositor.ts` (`PanelPaint.bg`, `paintPanelBg`), `preview/engine.ts` (`panelBgPaint`, `panelBgVideos` pool, destroyed on `forgetProtected`).
- UI: `PanelBackgroundFields.tsx` (card, via `PanelVisibility.tsx`), `PanelMenu.tsx` right-click "Background", `store/panelEdits.ts` (op wrappers, file pick adds to `layerMedia` in the same undo step).
- `test/panelBackground.test.ts` (new, 7 tests); docs: HANDOFF, CHECKLIST, spec plan "As built (G4)". Release-notes line already present in `planning/queue/0430-99b-prep-1.6.1.md` (mentions backgrounds), left as is.
- Helper: `planning/app/checks/lib/fresh.mjs` (spec `layerMedia`, per-panel `bg`), `planning/app/checks/g4-run.mjs`, `g4-debug.mjs` (gitignored).

## Commits
2082bbc Panels: per-panel backgrounds

## Checks
- `npm run typecheck`: clean.
- `test/panelBackground.test.ts`: 7/7 pass.
- Full `npm test` run twice: both 1366 tests, 1365 pass, 0 fail, 1 skipped; no flaky test seen. `npm run build`: ok.

## Agent findings
none consulted.

## Deviations / open questions
- Background is per scene panel only (no `PanelConfig.bg` project default); spec updated.
- Opacity < 1 blends over the scene's base colour (same in Preview and export), not over a media montage background.
- Not drawn on panel files exported on their own. A video background is not decoded on the "still" side of a scene transition in the Preview.
- Preview shows its "Panel n" label on an empty panel (pre-existing), the export does not: the 255 max in the P3 region numbers.
- Protected media: reuses the existing background path (private cache dir, `forgetProtected`); no dedicated protected-media test or in-app run.

## In-app checks (`node planning/app/checks/g4-run.mjs`, run twice, 10/10 both times)
- Project with four backgrounds saved and reloaded: PASS.
- Whole frame 0.5 s: PASS, mean 1.405. `planning/app/shots/h1-g4-t05-preview.png` / `-export.png`.
- P0 Fit bars on colour: PASS, mean 1.08 (max 8).
- P1 picture background: PASS, mean 1.08 (max 9).
- P2 looping video background: PASS, mean 1.49 (0.5 s), 1.61 (1.5 s).
- P3 empty panel, colour at 50%: PASS, mean 1.97; centre pixel 42,126,83 vs 40,124,82.
- Final screenshot `planning/app/shots/g4-final.png`; frames viewed by eye, they agree.
- Not run in-app: card fieldset and right-click menu.

## Manual checks needed
- Card fieldset and right-click "Background" menu (None / colour / "Picture or video…" file dialog / opacity slider as one undo step / Apply to all panels / undo-redo).
- Play a project with a video background (loop, sync).

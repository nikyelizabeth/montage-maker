Task: G5-background-areas · Result: partial (all of it is in except feather / soft edge)

Changes:
- `src/shared/montage/bgAreas.ts` (new): `BgArea`, `normalizeArea` (clamp, min 5%, full frame = none), `areaPx` (even pixels), presets, `matchPanelAreas`, `areaLabel`.
- `src/shared/montage/bgAreaDrag.ts` (new): move/corner drag maths with snapping (frame, centre, twelfths, other areas, panel edges; Alt = free), readout.
- `src/shared/montage/background.ts`: `BackgroundRule.area`, `BgLayer.area`, new fit `stretch`; a lone layer with an area is composited; the file reader repairs areas.
- `src/shared/montage/bgLayers.ts`: `patchLayer` area/fit, `splitLayers`.
- `src/shared/oplayer/defs.ts`: `background.setLayer` gained areaX/Y/W/H, fullFrame, fit; new op `background.split`.
- `src/main/bgSegments.ts`: area layers are made at the area's pixel size; `stackJob` crops the part under the layer, mixes and overlays it back at x,y; stretch; keys change only for area layers.
- `src/renderer/src/preview/backgrounds.ts`, `compositor.ts`: same picture in Preview (area-sized canvas laid at its pixels; `stretch`).
- `src/renderer/src/components/BgAreaHandles.tsx` (new), `PreviewPlayer.tsx`: area box, move grip, corner handles, live readout, guides, Esc cancels, one undo step per drag.
- `BackgroundFields.tsx`: "Split background…" select, Area X/Y/W/H fields + Full frame, Stretch in the fit list, area label next to the layer.
- `TimelineView.tsx`: header menu "Split background: …" items, area pill on each layer row.
- `PreviewPanels.tsx`: right-click on an empty background opens the Split menu.
- `store/backgrounds.ts`, `store/bgLayerEdit.ts`: area-edit active state; op type.
- `test/bgAreas.test.ts` (new, 7 tests); `test/background.test.ts` (a junk fit value was 'stretch', now 'zoom').
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`. The release-notes line in `planning/queue/0430-99b-prep-1.6.1.md` was already there (line 20), unchanged.

Commits: 914cdb8 Backgrounds: areas (backgrounds side by side)

Checks: `npm run typecheck` clean. `npm test` twice: 1378 tests, 1377 pass, 0 fail (1 skipped); `npm run build` ok. `test/bgAreas.test.ts` 7/7.

Deviations / open questions:
- Feather / soft edge: not done (task said "if practical").
- Area fit = the layer's existing `fit` (new value `stretch`); "split" turns layer `index` (default bottom) into the first area and adds one colour layer per further area.
- No separate time range per area: areas follow the existing scope rules (project or a scene's own stack).
- Not covered by a test: overlay presets on an area layer.
- The Preview right-click Split menu was added after the last in-app run (typecheck and build only).

In-app checks (`planning/app/checks/g5-run.mjs`; 13/13 steps pass; Split driven through the same `window.__mmOps` batch the menus use):
- A Split 2 side by side + image right: pass. `planning/app/shots/g5-a-split.png`, `h1-g5-a-*.png`. Preview vs export mean 3.06/255 (max 255 = moving video pixels).
- B Corner drag with real mouse events: pass (`g5-b-handles.png`, `g5-b-dragging.png`, `g5-b-after.png`); Esc puts it back: pass; mean 1.7 after.
- C Match panel layout on a 2x2: pass (`g5-c-match.png`, `h1-g5-c-*.png`); mean 1.34.
- D Overlap at 50%: pass (`g5-d-overlap.png`, `h1-g5-d-*.png`); overlap strip mean 1.83, max 3.

Manual checks needed:
- Click the Split menus themselves (Properties, Timeline ⋯ menu, Preview right-click).
- Feel of dragging the handles at normal size; Timeline area pill on narrow rows.
- A longer real video + image pair, and the Stretch fit.

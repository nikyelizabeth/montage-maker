Task: F5b-background-layers-timeline · Result: done

Changes:
- `src/renderer/src/components/TimelineView.tsx`: Backgrounds band is now a group (`'backgrounds'` in `collapsedGroups`, expanded layers as `bg:<k>` in the shared view state): header "Backgrounds (N)" + fold arrow + `⋯` menu, one row per layer (top first), label with eye / lock / name / opacity+blend, folded composite strip, click selects layer, drag label to reorder, row/label/block right-click menu (hide, lock, opacity presets + "Opacity…", blend, rename, move up/down, expand, delete with confirm), group menu (add colour / picture or video / set, expand/collapse all, reset with confirm).
- `src/renderer/src/store/bgLayerEdit.ts` (new): `bgLayerOp` (op check + `applyProjectBatch` in one `store.edit` = one undo step, also in the detached window), `bgAddMediaLayer`, `bgReset`.
- `src/renderer/src/store/backgrounds.ts`: shared selected-layer state (`selectBgLayer`, `useBgLayerSel`).
- `src/renderer/src/components/BackgroundFields.tsx` + `styles.css`: Properties > Background layer list (shown, lock, name, opacity slider coalesced, blend, up/down, delete with confirm) and the selected layer's name/rule fields. Quick Mode still edits the base layer only.
- `src/shared/montage/background.ts`, `bgLayers.ts`, `bgBand.ts`, `oplayer/defs.ts`: `BackgroundRule.name` / `.locked`, `BgItem.layer`, `Band.rows` (per-layer blocks/joins); op `background.setLayer` gets `name` and `locked`; set/move/remove refuse a locked layer.
- `src/shared/helpTopics.ts` ("Backgrounds": new "Layers and opacity" section), `docs/HANDOFF.md`, `docs/CHECKLIST.md`.
- Tests: `test/bgBand.test.ts` (rows), `test/bgLayersOps.test.ts` (name, lock).

Commits: 1fe9cd3 Timeline: background layers group with opacity

Checks: `npm run typecheck` clean. Covering tests (bgBand, bgLayers, bgLayersOps, oplayer, background) 46/46 pass. Full `npm test`: 1241 tests, 1240 pass, 0 fail (1 skipped). `npm run build` ok.

Agent findings: none consulted (not asked for).

Deviations / open questions:
- Task asked for "lock" and "name": F5a had neither, so I added `locked` and `name` to the rule and to `background.setLayer` (a blank name = automatic name, because the op schema rejects empty strings). Locked layers are refused by the ops, not only the UI.
- Item-level edits on timeline blocks (skip, own file/colour, boundary drag, reshuffle) stay on layer 0 blocks; blocks of upper layers get the layer menu only (their item overrides remain editable in Properties).
- Row heights: two fixed heights (18 px, 34 px "expanded"), no free resize.
- The Backgrounds group takes more header height (header 16 + one row per layer), so a short Timeline pane can push Panels out of view until the pane is enlarged (the in-app checks enlarged it).
- Test video: the check project (`t16-6.montage.json`, from earlier tasks) holds `bgv` = `%TEMP%\mm-test\samples\clip.mp4` in its extra media, not a file from `planning/spikes/tm/videos`; the page cannot add media without the native file picker. The new colour layer was added with the same op the menu runs (the menu's colour dialog is native).
- Export vs preview at 3 s (video layer + red layer at 45 %): left-bar pixel preview (255,140,140) vs export (255,152,139); mean abs diff over both bars 3.56/255. G and B differ from each other in the export only, so this is h264 chroma on saturated red (as noted in the B4 checks), not a layer/opacity error; F5a's raw-frame FFmpeg test stays within 3/255. I did not tighten or loosen anything for this.
- The test instance opened on a locked profile screen from an earlier task; per README I did not touch it and used `start.ps1 -Fresh` (data `%TEMP%\mm-c\fresh-20261103-151301`).

In-app checks (all with the isolated instance; shots in `planning/app/shots/`):
- Two layers (video + red 40 %), both rows, preview shows the video through the colour — pass — `f5-01-two-layers.png`
- Eye / opacity 75 % / move down / lock + disabled menu items / delete with confirm, each one undo step, undo restores the stack (script `f5-03-ui.js`, `pass: true`) — `f5-03-ui.png`
- Opacity 75 % changes the preview live (more red) — pass — `f5-04-opacity.png`
- Reorder (video above the red layer, preview shows pure video colours) — pass — `f5-05-reorder.png`
- Hide red layer (hatched row, preview without tint) — pass — `f5-06-hide.png`
- Properties > Background layer list; slider 30→35→45 = one coalesced step (45 %) — pass — `f5-07-card.png`
- 3 s export vs preview pixel — see deviations (diff 12/255 on one channel at the point, mean 3.56) — `f5-08-export.png`
- Detached Timeline: opacity via row menu reached the editor (0.45→0.5), its Undo took it back, header click folds to the composite strip — pass — `f5-09-detached.png`, `f5-09b-detached-folded.png`

Manual checks needed:
- Native colour dialog / file picker paths of "Add colour layer…", "Add picture or video layer…", "Add set…" (group menu and Properties buttons).
- Drag-to-reorder of a label with a real mouse (the menu's Move up/down was checked; the drag handler was not driven).
- Feel of the narrow label column (name is clipped to make room for the opacity; widen the label column with its grip) and of the Properties list layout in a narrow panel.
- Detached window: Properties card selection does not follow a click made in the detached Timeline (same as the existing Backgrounds band behaviour).

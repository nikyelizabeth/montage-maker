Task: G3-panel-borders-corners · Result: done

Changes:
- `src/shared/montage/panelEdges.ts` (new): model (`border {w,color,a?}`, `radius`, `shadow {dx,dy,blur,color,a?}`), cleaners, `normalizeEdges`, `laneEdges`, `setEdges`, `edgesPatch`, `copyEdges`, SDF coverage reference.
- `model.ts`, `timeline.ts`: optional `ScenePanel.border/radius/shadow`, `Lane.edges`. `generate.ts` (lane copy), `migrate.ts` (`normalizeEdges` on load), `graphs.ts` (`plainStack` off with edges).
- `src/main/panelEdgesGraph.ts` (new) + `sceneGraph.ts`: export (ring stream, corner mask + `alphamerge`, shadow stream with `boxblur`; HDR 10-bit variants; label regex extended).
- `preview/compositor.ts`, `preview/engine.ts`: Preview draws shadow, rounded clip, border (also with opacity and shaped transitions).
- `oplayer/defs.ts`: ops `panel.setEdges`, `panel.copyEdges`. `store/panelEdits.ts`: `setPanelEdges`, `copyPanelEdges`.
- UI: `PanelEdgesFields.tsx` (card, advanced mode, includes Apply to all panels / every scene / Clear), `PanelVisibility.tsx`, `PanelMenu.tsx` (right-click "Border & corners": border/corner presets, shadow on/off, more…, Apply to all panels).
- `test/panelEdges.test.ts` (new), docs: HANDOFF, CHECKLIST, `docs/spec/2026-11-03-panel-props-plan.md` ("As built"). Release-notes file already had "borders, rounded corners and shadows" (line 18): no change.
- `planning/app/checks/g3-run.mjs`, `g3-ui.mjs` (in-app checks; planning is gitignored).

Commits: 0ff9878 Panels: borders, rounded corners and shadow

Checks:
- typecheck: clean. build: ok.
- `npm test` twice: 1344 tests, 1343 pass, 0 fail, 1 skipped (both runs; no flaky test seen).
- New `test/panelEdges.test.ts`: 10/10 (defaults/old project renders same graph, junk clamping, save/load, ops + undo isolation + refusals, apply to all, graph order/labels, real FFmpeg pixels vs shared coverage maths (max diff ≤ 6/255 over the whole panel), border-only, opacity+corners, shadow, 10-bit).

Agent findings: none consulted.

Deviations / open questions:
- Shadow is implemented (practical): Preview uses a Gaussian blur matching the export's 2-pass box blur, so shadow blur differs slightly.
- `geq` pixel reads stop one pixel short of the right/bottom edge (found by the FFmpeg pixel test), so the corner mask is a separate gray stream merged with `alphamerge` rather than a geq over the picture (noted in HANDOFF and the plan).
- Looks are per scene panel and not shared across `link`ed panels (opacity is). "Apply to all panels" offers this scene or every scene.
- Edges are not drawn on panel files exported on their own (as with opacity).
- Panels use a per-frame `geq` for masks: not benchmarked for long exports at 4K.

In-app checks (isolated fresh instance, media from planning/spikes/tm):
- A0 no edges, Preview vs export: PASS, mean abs diff 1.149 (125 px > 8).
- A1-A2 ops set border+radius+shadow on panel 1, radius on panel 4, translucent border on panel 3: PASS.
- A3 2x2 frame with rounded corners + 6 px border + shadow, Preview vs export: PASS, mean 1.224, max 188, 3251 px > 8 (about 1 px line along the new edges; anti-aliasing/downscale). Screenshots checked by eye, they match: `planning/app/shots/h1-g3-edges-preview.png`, `h1-g3-edges-export.png` (also `-p1-`, `-p4-` regions).
- A6 shadow in the gap (27,50,70) vs (25,48,71), A7 rounded corner pixel (42,79,111) vs (40,78,111): PASS.
- B1 undo x3 removes all edits: PASS.
- UI (`g3-ui.mjs`): menu lists Border & corners, "Border: Medium (6 px)" sets a 6 px border; card shows the Border, corners, shadow fieldset: PASS. Screenshot `planning/app/shots/g3-ui-after-preset.png`.

Manual checks needed: feel of the card controls (colour pickers and number fields merge into one undo step per focus); a long real export with several shadowed panels for speed.

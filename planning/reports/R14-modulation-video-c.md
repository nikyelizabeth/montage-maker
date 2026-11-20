# R14-modulation-video-c — report
Agent: claude-opus
Result: done (cp1–cp4). UI review queued: planning/queue/0200a4bb1-UIREVIEW-R14-modulation-video-c.md.

## Journey status
Music Video: a song modulator can now move one timeline lane (Main, B-roll, ...) as well as the whole picture, in Preview and in the exported file, behind Labs `labs.pictureModulation`. No existing journey stage changed: without lane bindings the scene graph is byte-identical (`sceneGolden` passes; test asserts no `lm` label), the scene cache key is unchanged (`laneModKey` returns null), and the direct single-clip export path is only skipped when a lane is modulated.

## What / why
- **cp1 Export** — `src/shared/music/visualModTrack.ts`: `isLaneLayer` (`p1`, `p2`, ...), `laneTracks`, `sliceVisualKeys(keys, t0, t1)` (one scene's window of the keys, moved to start at 0: a key at each end with the full keys' value there, inner keys unchanged, so linear pieces stay on the same lines and hold keys hold the same values); `visualModOutputChain` takes an optional lane `{ background, n }` (scene colour under the moved cell, unique pad labels `lmk<n>?`, blur filter `gblur@lmb<n>`). `src/main/visualModExport.ts`: `withLaneModulation(plan, lanes, fps)` (panel number -> scene-local keys via the ScenePanel id), `laneModKey`, `laneModChain`. `src/main/sceneGraph.ts`: per lane, after trim/restamp/flip and before border/corners/opacity, `[lmi<n>] chain [lmo<n>]`; the per-scene prefix rename covers the new labels and the blur instance (joined scenes). `src/main/render.ts` (registration lines): `ScenePlan.laneMod`, lane tracks computed once per batch 0 from `combinedMusicSection`, applied in `planAll` and the reframe version pass, `sceneKeyOf` includes `laneModKey`, `mayDirect` off when a lane is modulated.
- **cp2 Preview** — `visualModPreview.ts`: `previewPictureTracks`, `PictureModulation.laneAt(project, laneId, F)` (same keys, cached per music/fps/duration), `combineLaneMod(clipKf, laneState)`: position adds, scale and opacity multiply, rotation adds, crop stays. `engine.ts`: `panelPaints` samples the lane at `sceneFrames(scene).f0 + localFrame`, `paintShot` combines it with the clip's keyframes and sets `modFilter` (colour/blur). `compositor.ts` (one field + one line): `PanelPaint.modFilter` applied as the canvas filter when the keyed cell picture is laid.
- **cp3 UI** — `modulatePicture.tsx`: **Apply to** (Picture, then every timeline lane by its timeline name, defaulting to Picture) between the rows and **Add**; Add puts the binding on the chosen target. The single-layer notice now shows only for layers that are neither the picture nor a lane.
- **cp4 Help** — docs/help/music-video/music-driven-visuals.md: Apply to, lane Preview pair (2 new real shots), limits (lane moves inside its cell over the scene colour; edges/background stay; clip-keyframe combine difference; other layers not drawn; HDR scene colour not converted), evidence. Refreshed the mirage + light dialog shots. COVERAGE + OFFLINE-INDEX rows; offline help regenerated; MAP regenerated.

## Commits
- fa7dea845 cp1 export lane modulation + parity/real-FFmpeg tests
- d01dee255 cp2 Preview lane modulation + combine-rule test
- 096027de6 cp3 Apply to + harness + shots
- (this commit) cp4 help, COVERAGE/OFFLINE-INDEX, offline help, MAP, no-cycle type, report, STATE, log, UIREVIEW follow-up

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts test/modulationVideoParity.test.ts test/modulationVideoLanes.test.ts test/sceneGolden.test.ts`: `ℹ tests 25`, `ℹ pass 25`, `ℹ fail 0`. New in modulationVideoLanes.test.ts (6): lane ids; **lane value in Preview == export expression on every frame of two scenes for all 9 properties, second scene past the 2 s song end (|diff| ≤ 1e-4)**; slice values == full values (linear + hold); scene graph (no keys -> unchanged graph and null key part; lane chain labels, blur instance, key part changes with keys and with the scene window, joined-scene prefixes); Preview combine rule + with no clip keys equal to `visualAt(visualModGeometry(keys))` (what the export's chain evaluates) on 100 frames; **real FFmpeg: lane p1 of the second scene, white lane over black: visible (> 200) on a frame where the full keys say opacity 1 and faded (< 30) where they say 0** (scene start as time offset).
- Earlier in the task also `test/panelStacking.test.ts test/panelEdges.test.ts` 28/28 with the above.
- Full suite once before the last commit: `ℹ tests 6095`, `ℹ pass 6085`, `ℹ fail 0`, `ℹ skipped 10`.
- `npm run typecheck`: clean. `npm run build`: ok. `npm run lint:boundaries`: "ratchet ok", 11 cycle components (a sceneGraph <-> visualModExport type cycle I introduced was removed with a local structural type). `npm run docs:map`: 2606 files. `npm run help:offline:gen`: 139 pages.

## In-app (planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs)
- 1366x768: passAll. 1440x900: passAll. New checks: **Preview fades lane p1 between frame A (0.25 s) and B (1.25 s) only with its lane binding**: 4x4 block means, lane minus control drop = `[96,97,0,0,96,97,0,0,0,...]` (control drop all 0), at both sizes; lane rows play (no notice); "Apply to" = `Picture, Main, B-roll, B-roll 2, B-roll 3` (values p1..p4, never shown); Apply to Main + Position left/right adds "Main · Position left/right" that plays; group order head, rows, Apply to, Add. All earlier checks (7 themes x 100/150 %, states, Tab walk, Ctrl K) still pass with 5 cards.
- Shots: planning/app/shots/r14-modulation-video-lane-frameA/B-<size>.png and control-frameA/B (the Preview canvas itself), plus the theme/state/ctrlk shots. Read myself: lane-frameA/B 1366 (Main lane top left shown, then black; other three lanes unchanged) and light-150-1440x900 (Apply to and Add align with the rows, no clipping).

## Decisions (Codex decision, safest in-scope option)
- **Lane = cell picture.** A lane's move is applied to its cell picture before edges, panel background slice and opacity, inside its rectangle (position is a fraction of the cell), over the scene colour, like clip picture keyframes. It never spills over other lanes, and the existing edges/opacity pipeline stays untouched.
- **Per-scene key window.** The keys stay the whole-timeline keys (shared with the Preview); each scene graph gets `sliceVisualKeys` of its frames, so graphs stay short and frame 0 of the scene stream = the scene's first output frame.
- **Combine rule** as the task says (position adds, scale/opacity multiply, rotation adds) in the Preview. Exact against the export when the clip has no own picture keyframes (tested); with both, the export moves the already keyed cell, so a clip that is itself offset can differ — documented in help, not hidden.
- **Colour/blur in the Preview** go on the keyed cell picture only (the export filters the whole cell incl. bars); bars are the scene colour, so this shows only with blurred bars.
- **HDR**: the scene colour under a moved lane comes from `visualChain` in SDR (no conversion); black is exact. Documented; not a gate.
- **Reframe versions** (vertical/square compose) get the same lane keys.
- **Files touched outside the literal Owns**, each a registration needed by the checkpoints: `src/main/render.ts` (ScenePlan field, planAll/reframe/sceneKeyOf/mayDirect lines), `src/renderer/src/preview/compositor.ts` (`modFilter` field + one line), `test/modulationVideoParity.test.ts` (old assertion that p1 is not drawn), docs/help/COVERAGE.md, docs/help/OFFLINE-INDEX.md, src/shared/offlineHelpPages.generated.ts, docs/MAP.md, docs/help/music-video/images/*.

## Follow-ups
- planning/queue/0200a4bb1-UIREVIEW-R14-modulation-video-c.md (new, UI reviewer step).
- Not queued (limits recorded in help): exact export composition with clip keyframes in the Preview (needs a compositor change: outer transform on the cell), HDR conversion of the scene colour under a moved lane, overlay Layer ids as targets (manager decision: later step).

## Deviations / not done
- Dirty on entry and not committed (not this task's): many planning/app/shots/* (other checks), planning/app/checks/ux-export-versions.mjs, the deleted planning/ALERT-A-stray-renderer-music-folder.md, and others listed by `git status` at start.
- `CODEX-TASK.md` showed modified on entry (the runner's promotion); committed with the STATE updates.

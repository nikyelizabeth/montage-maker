Task: T16-2-D2-backgrounds-build-step-2 · Result: done

## Changes
- `src/main/bgSegments.ts` (new, pure): `planBackground` (a scene's background segment, made of item-body pieces plus transition pieces mixed from two handles, keyed like clip segments), `bgPieceJob` (FFmpeg inputs and graph for colour, photo, video and GIF items; fit/fill/blur; loop/trim/freeze; filters; overlay presets on the montage clock), `bgPiecesToMake`, `bgOverlayLayers`.
- `src/main/graphs.ts` (new): `framedGraph`, `joinGraph`, `clipFit`, `ffColor`, `Look` moved unchanged out of `render.ts` so clip and background segments share them.
- `src/main/render.ts`: `ScenePlan.bg`. `sceneGraphRaw` uses the background segment as the base input (cards too, never the xstack path). `sceneKeyOf` adds `['bg', key]` only for media backgrounds. Scene-transition input numbering fixed for the extra input. Background pieces are encoded in `prepareSegments` (a hardware-encoder failure falls back to the CPU). Multi-piece backgrounds are joined in lane assembly. `describeBatch` gets background workload terms; `estimateBytes` counts the segments; the sample leaves backgrounds out.
- `src/main/overlays.ts`: `layersPlan` split out of `prepareOverlays` (same behaviour), reused for background presets.
- `src/shared/estimate.ts`: `BatchWorkload.backgrounds`, costed in the prepare and overlays stages, plus the assemble note and a disk item "New background segments".
- `src/shared/montage/background.ts`: resolver change. A `single` media rule with scene units now keeps playing across scene cuts instead of restarting.
- `src/shared/montage/transitions.ts`: the private `plan` is exported as `planJoins`.
- `test/bgSegments.test.ts` (new, 6 tests).
- `docs/HANDOFF.md`: Completed, Verification log, Unresolved, and "Exact next step" now points to B3. Plan file: status line and "Changes during build" for B2. CHECKLIST not ticked (B2 isn't the last task).

## Commits
- `1d98b46` Phase D: D2 backgrounds part, plan task 2: export of media backgrounds

## Checks
- `npm run typecheck`: clean.
- `npm test`: 390/390 pass (new `bgSegments.test.ts` 6/6, `background.test.ts` 14/14 still pass).
- `npm run build`: OK.

## Deviations / open questions
- **Resolver behaviour change** (recorded in the plan's "Changes during build"). With the default scene unit, B1 restarted a project-wide video at its in-point in every scene. Plan §2.1 says such a video keeps playing across cuts, so a `pick: 'single'` media rule at the same scope in adjacent scenes now continues. Sets still restart each picked item. If the product owner wants a restart per scene instead, it's a one-line revert.
- **Transition handles:** the outgoing item keeps playing past its end, and the incoming item holds its first picture before it starts. B4's preview must match this.
- **The estimate's sample excludes backgrounds;** the plan-based estimate costs them. Background decoding uses the "unknown" codec rate.
- **Not consulted:** `qa-engineer`. The plan schedules its review of B1–B10 at B11, and TASK.md only asks for it on the last task.
- **Permissions:** shell commands other than npm, the harness scripts and `node` checks were refused here (python, sed, npx). So I checked frames inside the app window, and checked unused imports by hand rather than with `tsc --noUnusedLocals`.

## In-app checks
Test instance with isolated data in `%TEMP%\mm-c\data`. Project: `%TEMP%\mm-c\t16-2\bg.montage.json` (1280x720, gutter 10 %, scenes of 3 s + 2 s). Exports went through the real job queue into `%TEMP%\mm-c\t16-2\out`; the output folder setting was restored afterwards.
- `t16-2-probe.js`: read the test media's sizes and lengths. **Pass.** `planning/app/shots/t16-2-probe.png`
- `t16-2-export.js`: three exports, all done with no missing inputs: a photo background (fill), a video background (blur, in 0.5 s, trim) and a set (red / photo / GIF every 1.5 s, sepia filter, 0.4 s dissolves). **Pass.** `planning/app/shots/t16-2-export.png`
- `t16-2-frames.js`: read the exports back in the window. **Pass.** `planning/app/shots/t16-2-frames.png` (contact sheet; rows photo / video / set)
  - All three are 5.0 s.
  - Photo: the gutter shows the photo throughout.
  - Video: the gutter shows the video until 3.2 s and is black from 3.6 s. The source ends at 3.5 s, so this is the trim working.
  - Set: sepia red at 0.2 s and again at 4.6 s (the cycle), with the photo in between.
- `t16-2-export2.js`: a video background through a 0.6 s scene dissolve, and a single-scene montage. Both done. **Pass.** `planning/app/shots/t16-2-export2.png`
- `t16-2-frames2.js`: the background is in the gutter at every sampled time, including inside the scene transition. **Pass on content.** The check itself reported `pass: false` only because I assumed a 5 s length, and the single-scene montage is 6 s. `planning/app/shots/t16-2-frames2.png`

## Manual checks needed
- Watch the exported files in `%TEMP%\mm-c\t16-2\out` for motion and loop seams: does the video background play smoothly, and do the set's dissolves look right?
- Not covered by any check yet:
  - overlay presets on a background
  - a HEIC or rotated photo used as a background
  - a missing background file in a real export
  - the estimate's background numbers against measured times
- Letterbox bars still show the base colour (B3 scope). The preview doesn't draw media backgrounds yet (B4 scope), so preview and export differ for media backgrounds until then.

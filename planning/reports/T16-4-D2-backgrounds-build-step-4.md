# Report

Task: T16-4-D2-backgrounds-build-step-4 · Result: done

## Changes
- `src/renderer/src/preview/backgrounds.ts` (new): `BackgroundPainter`. It draws a scene's background items as one canvas-sized picture for `paint`'s `Backdrop` (`through` from `showsThrough`), only when the export makes a background segment. Each item is drawn like the export's piece: base colour, then the picture through the panel path over the whole frame (Fill with focus, Fit on the base colour, Blur over `blurredCover`), filters via `filterGL`, colour items filtered with `filterFrame`, then overlay presets (`drawPreset`, montage clock). Item transitions use the join weights: dissolve, fade, shaped via `transitionGL`, or a crossfade without WebGL2.
  - Photos come from `ImageCache`; videos, GIFs and HEIC come from proxies only, with the base colour until they are ready.
  - Videos play on a separate 2-element pool. Each continuous stretch of one file switches elements, and the next stretch is parked on the free one. An incoming item holds its first picture and an outgoing one plays on.
  - Scene transitions: the standing side is frozen on its edge frame.
  - Pause when covered: nothing is drawn and the element is paused, with a 0.5 s preroll before it shows again.
- `src/renderer/src/preview/engine.ts`: owns the painter. Background proxy requests are added to the preparing count; solo and scene-join paths pass Backdrops; pause, stall, `forgetProtected` and destroy handle the painter; `diagnostics().backgroundVideos`; `COMPOSITE` is re-exported.
- `src/renderer/src/preview/decoders.ts`: `VideoPool` option `{ single }` (one element per slot).
- `src/renderer/src/preview/compositor.ts`: `COMPOSITE` moved here.
- `src/shared/montage/background.ts`: new `bgRuleOf`, `pausesWhenCovered`, `bgCoversScene`, `bgJoins`, `bgFrameAt`, `bgVideoTime`. `showsThrough` now uses `bgRuleOf`.
- `src/main/bgSegments.ts`: `planBackground` uses the shared `bgCoversScene`/`bgJoins` (same behaviour).
- `test/background.test.ts`: 3 new tests (frame plan and transition weights, video time: handles/loop/freeze/trim at the export's frame, pause rule).
- `docs/HANDOFF.md`: Completed, Verification log, Unresolved issues, and "Exact next step" now points to B5. `docs/spec/2026-11-01-d2-backgrounds-plan.md`: status B1–B4 and "Changes during build" B4. CHECKLIST not ticked (B4 isn't the last task).

## Commits
- `96998ca` Phase D: D2 backgrounds part, plan task 4: preview background decks

## Checks
- `npm run typecheck`: clean.
- `npm test`: 395/395 pass (392 before + 3 new).
- `npm run build`: OK.

## Agent findings
None consulted. TASK.md limits `qa-engineer` to the plan's last task, and B11 reviews B1–B10.

## Deviations / open questions
- The two background elements are 2 slots of one element each, rather than one slot with 2 decks. This lets both sides of a transition, and the next stretch, each have their own element. Recorded in the plan's "Changes during build".
- `planBackground` was changed slightly so the export and preview use the same shared helpers. Its behaviour is the same and its tests pass.
- The parity measure differs from a plain whole-frame difference. Whole frames differ by about 7/255 on photos everywhere (colour conversion when the exported video is decoded) and by 12–18 inside clip dissolves (detail lost when the crossfade is encoded). Both also happen with no background in the cells (`t16-4-diag*.js`, and not a frame offset), so they come from the existing pipeline. Parity is therefore measured on the pixels where the preview draws the background. Noted under HANDOFF "Unresolved issues" for a later parity pass.
- Known limit: if a scene transition between two different background videos happens at the same frame as an item transition, three elements would be needed. For those frames the standing side shows its base colour.

## In-app checks
Test instance, project `%TEMP%\mm-c\t16-2\bg.montage.json` (1280x720), preview at scale 1. Run `t16-4-common.js` first.
- `t16-4-export.js`: **pass**. Exports a join between a contain and a cover clip (photo3 cropped to the panel's shape on Adaptive, next to portrait photos with bars), once with a dissolve and once with a radial wipe, over a video background with show-through. Both jobs done. Screenshot: `planning/app/shots/t16-4-export.png`.
- `t16-4-parity.js`: **pass**. Compares preview and export frames for 4 variants (the B3 dissolve and wipe exports, plus the 2 new mixed exports) at 6 times each (24 samples, all settled), on the pixels where the preview draws the background.
  - Outside dissolves: mean difference 0.08–1.6/255. This includes mid-clip frames, inside the radial wipes and after the scene cut, where the video continues.
  - Inside dissolves: 6–21/255, the same as with no background in the cells (show-through off: 12.7–17.9).
  - At most 2 background video elements (1 here). Screenshot: `planning/app/shots/t16-4-parity.png`.
- `t16-4-b2.js`: **pass**. Compares against the B2 exports.
  - Video background, Blur fit: 1.5–1.6/255, and the base colour after its trimmed end.
  - Set of colour, sepia photo and GIF with dissolves between items: 1.0–1.8/255.
  - Photo background, Fill: 7.4/255, the same as photos in panels (7.2).
  - Screenshot: `planning/app/shots/t16-4-b2.png`.
- `t16-4-pause.js`: **pass**. With gutter 0 and Fill, the panels cover the background. While playing, the background element stays paused by default, and plays with `pauseCovered: false` or with `sound` on. Screenshot: `planning/app/shots/t16-4-pause.png`.
- Diagnostics (no pass/fail): `t16-4-diag.js` (`planning/app/shots/t16-4-diag.png`), `t16-4-diag2.js`, `t16-4-zoom.js` (`planning/app/shots/t16-4-zoom.png`).

## Manual checks needed
- Playback feel: a project-wide video background plays smoothly across scene cuts and does not stutter when panels stop covering it (preroll).
- Not covered by the checks:
  - Shaped and fade transitions between background items (only unit-tested).
  - Overlay presets on a background.
  - A HEIC background through its proxy.
  - Protected or locked background files, and strict mode (should show the base colour).
  - The no-WebGL2 fallback.
  - Two different background videos meeting at a scene transition.

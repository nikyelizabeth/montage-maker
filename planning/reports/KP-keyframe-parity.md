Task: KP-keyframe-parity · Result: partial (Ken Burns passes fully; keyed clip 6/7 by the control+0.5 rule, one frame 0.1 over)

## Changes
- `src/shared/montage/kfVisual.ts`:
  1. **Edge difference (cause: a 2-frame time offset, not crop geometry).** The crop/scale math in Preview and export is the same. The export sampled the keys at `in/fps`, but ffmpeg's `perspective` counts `in` from 1, so every keyed frame was one frame ahead. It is now `(in-1)/fps`.
  2. **Colour shift.** The keyed chain went yuv420p -> rgba -> yuv420p (two lossy swscale conversions, about -3 levels). The chain now stays in YUV: yuva420p10le for the moved picture and the cell colour (10 bit because `perspective` and `blend` truncate, which left it 1-2 levels dark at 8 bit), then back to yuv420p / yuva420p inside the chain.
  3. The transparent margin around the picture is now the cell colour at alpha 0 (was black), which removes a thin dark line at the cell edge when rotated.
- `src/main/segmentGraph.ts`: `KFV_VERSION` 1 -> 2 (cached keyed segments are rebuilt).
- `test/kfVisual.test.ts`: expression expectation updated; new real-ffmpeg test that frame n is at n/fps within 1 px.
- `test/kfColour.test.ts` (new): real ffmpeg, keyed chain (x / opacity / crop keys, opaque and transparent) keeps colours within 1 level of the plain chain; opacity blend matches an RGB mix within 2.5.
- `planning/app/checks/qa163-kb.mjs`, `k1d-run.mjs`: pass `exportShift: -0.5/30` and use the rule mean < control + 0.5. Reason: `ffmpeg -ss` at a frame's middle returns the NEXT frame, so the old harness grabbed the export one frame late and hid half of the offset. `planning/app/checks/kp-shift.mjs` (new): the measurement that found the offset (export frame shift sweep).

## Commits
one commit: "Keyframes: export samples at frame time, keyed chain stays in YUV"

## Checks
- typecheck: clean.
- Full `npm test`: 1760 tests, 1759 pass, 0 fail, 1 skipped. `npm run build`: ok.

## Agent findings
none consulted.

## Deviations / open questions
- The task said "crop geometry differs"; it was not geometry but time (see above). No change to the shared sampler's crop math was needed.
- k1d-run: 4 of 5 compared frames within control + 0.5; 0.2 s is 1.75 vs limit 1.65. Remaining difference is anti-aliasing of the rotated edges (about 12k values over 8, max 75) and a small residual from `perspective`'s per-plane handling; I stopped there. The 8-bit-only version of this fix gave 1.1-1.95.
- Visible effect on users: keyed export motion now matches the Preview (one frame earlier than before); re-exported projects differ by that shift.

## In-app checks
- `qa163-kb.mjs`: 6/6 pass. Means 1.20 / 1.08 / 1.00 / 1.00 vs control 1.15. Edges at 0.2 s are x=116 and x=1153 in both Preview and export (shots `planning/app/shots/h1-qakb-0_2-preview.png` / `-export.png`, looked at); 1.0 s `h1-qakb-1-*.png`.
- `k1d-run.mjs`: 6/7 (means 1.75 / 1.41 / 1.15 / 0.79 / 1.44 vs control 1.15). Edge shapes match at 0.7 s (`planning/app/shots/h1-k1d-0_7-preview.png` / `-export.png`, looked at).

## Manual checks needed
- Play a keyed export (move + rotate + opacity) against the Preview by eye; a keyed clip over a show-through background (transparent path, covered only by the ffmpeg unit test); a video clip with keyframes in an HDR export.

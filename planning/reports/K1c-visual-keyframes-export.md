Task: K1c-visual-keyframes-export · Result: partial

Changes:
- `src/shared/montage/kfVisual.ts` (new): one shared sampler use (`sampleProp`/`kfExpr`); `visualKeyframes`, `visualAt`, `visualCorners` (expected rectangle), `perspectiveOptions`, `visualChain`.
- `src/main/segmentGraph.ts`: `segmentPicture` adds the keyed transform after the framed cell picture (SDR and HDR "SDR route"); clip frames counted from the first frame; cache key `kfv:<version>:<keys>` (picture keys only); `hdrNative`/`hdrLimit` treat visual keys like effects ("keyframes").
- `src/shared/timeline.ts`, `src/shared/montage/generate.ts`: `Clip.kf` (picture keys only) copied from the clip instance.
- `test/kfVisual.test.ts` (new): 6 tests.
- `test/kfSpike.test.ts`: emptied scratch file; could not be deleted unattended (rm refused). NOT committed; please delete.

Method: framed cell picture -> one `perspective` filter (`sense=destination`, `eval=frame`, `in`/fps as time) with a 2px transparent margin, crop back, overlay on the cell colour. x/y, scale, rotation, crop box are one corner transform; opacity is a `blend` with the cell colour. Frame size stays constant.

Commits: "Keyframes: visual keyframes in the export (position, scale, rotation, opacity, crop)"

Checks: typecheck clean. `npm test`: 1709 tests, 1708 pass, 0 fail. `npm run build` ok. Real-FFmpeg test: bbox at frames 0/6/12/18/24 within 3px of `visualCorners` (observed <=2px); opacity within 14 grey levels; crop checked.

Deviations / open questions:
- Not done: effect-strength (`fx`) keys (no effect takes a numeric strength yet). Panel/overlay/text/layer keyframes not rendered (out of scope).
- Crop keys are relative to the framed cell picture, not the raw source; Preview (K1d) must match (`visualCorners` is the reference).
- Show-through clips use a transparent canvas; bezier = 24-piece flattening.
- HDR native clips with visual keys fall back to the SDR route.
- Rules text about speed/reverse/freeze belongs to another task.

In-app checks: none.

Manual checks needed: key position/scale/rotation/opacity on a clip, export, view result (Preview doesn't draw them yet).

Task: T32-inapp-checks-panel-delete-and-opacity · Result: done (all in-app checks pass; no bugs found, no code changed)

## Changes
- None to source. Untracked `test/hdrSpike.test.ts` left alone. New gitignored check scripts only: `planning/app/checks/t32-*.js`, `planning/app/t32-frames.mjs` (unused, see Deviations).

## Commits
- none (no fixes needed)

## Checks
- `npm run build`: OK (run at the start). `typecheck` / `npm test` not re-run: no source change since the T30 commit (500/500 then).
- Test project: 2x2 auto-grid, 1280x720, background #2040c0, four photos (photo2 and photo4 are the same image, used as the "full opacity" reference). Files in `%TEMP%\mm-c\t32`.

## Agent findings
- none consulted

## Deviations / open questions
- Pixel readback of the preview canvas lags one repaint, so each pixel read was taken in a separate call after the state had settled. The values below are from those settled reads.
- `node planning/app/t32-frames.mjs` (ffmpeg frame sampling) was refused three times as a single simple command. I did the export-pixel sampling inside the app instead (a `<video>` of the exported file drawn to a canvas, `t32-10-exportpx.js`). Frame decoding there is the browser's, not ffmpeg's, so it's a close but not byte-exact read. `t32-frames.mjs` is an unused scratch file and can be deleted.
- In Quick the panel card also shows the "also mute this panel's sound" checkbox next to Hide/Show/Delete. There is no slider or number field. This is probably intended (mute is off by default) but is more than "only Hide/Show/Delete".

## In-app checks
- Hide a panel: PASS. Opacity 0 in the project, preview pixel = background exactly (32,64,192) (`planning/app/shots/t32-06-hide.png`)
- Slider 50%: PASS. Preview pixel (77,108,142) vs expected blend of the full-opacity pixel (121,151,92) and the background (32,64,192) = (77,108,142), exact (`t32-08-slider-50.png`)
- **Parity (2 s range 0.5-2.5 s, panel 1 at 50%)**: PASS.
  - Export pixel in the panel: (66,106,153). Expected blend from the export's own panel 2 (103,145,111) with the background: (68,105,152). Max difference 2/255, at both 0.5 s and 1.0 s (`t32-10-exportpx.png`).
  - Blend ratio in the export is about 0.48-0.52 per channel, so it is a 50% blend.
  - Preview vs export pixel values differ at the same spot (77,108,142 vs 66,106,153). The full-opacity panel 2 also differs between them (121,151,92 vs 103,145,111), so that gap comes from the picture itself (preview 640 px canvas vs 1280 px export, fractal detail, colour conversion), not from the blend. No preview/export blend difference found.
- Delete a panel in the 2x2: PASS. Panel 4 deleted, a hole showing the background; the other three rects stayed at (0,0,.5,.5), (.5,0,.5,.5), (0,.5,.5,.5) with their images unchanged (`t32-13-deleted.png`). Undo label "Undo Delete panel 4".
- Quick shows only Hide/Show/Delete (plus the mute checkbox, see above), no slider: PASS (`t32-15-quick.png`)
- Undo/redo: PASS. Undo restores 4 panels and the grid layout; redo restores the hole; a second undo/redo pair restores and re-applies the opacity (`t32-14-undo.png`)
- Save and reopen: PASS. The saved file has opacity 0.5 on panel 1 and three panels (indices 0,1,2) with a custom layout; reopening from the Recent menu gave the same state (`t32-16-save.png`, `t32-17-reopen.png`)

## Manual checks needed
- The QA by-eye items from T30 are still open: see-through panel with blurred or show-through bars over media; shaped clip transition and scene transition with a see-through panel; hidden panel's sound with and without "also mute".
- Layout editing: select a panel and use the bar's opacity/Delete; arrow keys on the slider must not nudge the panel (not run).
- Delete with "every scene that uses this layout" and several scenes (the test project had one scene, so the scope choice wasn't offered).
- Downgrade decision from T30 (panel numbering after delete vs 1.3.0/1.2.x timelines) still waits for the owner.

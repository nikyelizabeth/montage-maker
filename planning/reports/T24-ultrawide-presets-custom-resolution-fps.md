# Report

Task: T24-ultrawide-presets-custom-resolution-fps · Result: done

## Changes
- `src/shared/outputLimits.ts` (new): the grouped size presets (landscape 16:9 / ultrawide / vertical and square). Ultrawide adds 5120×1440 and 3840×1080 (32:9) and 3440×1440 and 2560×1080 (21:9). Also custom-size rules (`resolutionProblem`, `parseCustomResolution`, `isValidResolution`: whole and even numbers, 16 to 8192 a side), `encoderMaxSide` (hardware H.264 on NVENC, QSV and AMF: 4096; everything else: 8192), and `checkOutput`. `checkOutput` gives a size problem with an HEVC/AV1 suggestion and a CPU option, plus notes when a size or rate goes past the codec's highest level (H.264/HEVC/VP9 6.2, AV1 6.3: 35,651,584 samples per picture, 4,278,190,080 samples per second). Containers hold up to 65,535 a side, so no container is ever flagged at sizes up to 8192.
- `src/shared/setup.ts`: `FPS_CHOICES` is now 24/25/30/50/60/120. Added `ADVANCED_FPS` (144, 240), `HIGH_FPS_NOTE` and `fpsChoices(advanced, current)`. `cleanDraft` accepts any valid size and the 144/240 rates.
- `src/renderer/src/components/ResolutionPicker.tsx` (new): a grouped size picker plus "Custom size…" with width × height fields. A valid size is applied as you type; an invalid one shows the message and changes nothing.
- `SettingsPanel.tsx` (Export settings): uses the picker; the FPS list comes from `fpsChoices` (144/240 in Advanced Mode only); the high-fps note shows above 60. `RESOLUTIONS` is removed and the summary uses `resolutionLabel`.
- `montageSections.tsx` / `AdvancedView.tsx`: `montageSections(ctx, advanced)` passes the mode to `OutputFields`.
- `SetupWizard.tsx`: uses the picker; 144/240 are offered when the start mode is Advanced.
- `ExportSetup.tsx`: adds an "Ultrawide" orientation with the four ultrawide presets, and "Custom size…" with the fields. The fps list has 144/240 outside Quick Mode, with the high-fps note. Encoder-limit message: H.264 on a hardware encoder above 4096 disables Export, explains why, suggests HEVC/AV1 and offers "Encode this export on the CPU (slower)". The quality line then shows the x264 setting. Level notes appear below.
- `src/main/render.ts`: new `fitEncoder` / `segmentEncoderFor`. Final and clip-segment encoders never get a size beyond their limit and use the CPU instead. This applies to the final encode, the clips, the sample and describe/estimate. Before this, an H.264 NVENC export above 4096 would have failed partway, fallen back to the CPU, and blocked NVENC for the whole session.
- `src/main/estimate.ts`: passes the size to `formatEncoderNow`, so the estimate costs the encoder that will really be used.
- `src/main/txgraph.ts`: a shaped-transition mask bigger than the 256 MB mask cache is now generated frame by frame. Before, it was held whole in memory: 5120×1440 × 240 frames is 1.8 GB, and two 2560×1440 panels × 144 frames is 531 MB, which the 240 fps export below used.
- `styles.css`: styles for the custom-size fields.
- `test/outputLimits.test.ts` (new): 6 tests covering presets/groups, custom validation, encoder limits, rate/level limits, the fps lists including Advanced-only 144/240, and setup draft handling.

## Commits
- `4b9dc41` Output: ultrawide presets (32:9, 21:9), custom resolution, 50/120 fps and 144/240 fps (Advanced), encoder size limits

## Checks
- `npm run typecheck`: clean.
- `npm test`: 460 tests, 460 pass, 0 fail.
- `npm run build`: OK.

## Deviations / open questions
- I added **1440p landscape (2560×1440)** to the shared preset list. The export dialog already offered it, and one shared list keeps Settings, setup and the export dialog the same. Easy to drop if unwanted.
- The **CPU opt-in is a dialog-only choice**: the request and project formats are unchanged. The main process always uses the CPU when a hardware encoder can't make the size, so exports queued without the dialog (other paths, re-queued jobs) never fail on size. The job's stage line shows "CPU (x264)".
- **Clip segments** above 4096 use the CPU silently. They are internal intermediates, and segments only run on hardware when Custom performance has "hardware segments" on, or a benchmark chose it.
- **Encoder limits are taken from documentation, not tested here at the limit.** AMF H.264 is capped at 4096 like the others. Some AMD chips stop at 4096×2160 high, which the rule doesn't model. NVENC HEVC/AV1 is taken as 8192 (Turing/Ada documentation).
- **Level overruns are notes, not blockers.** Examples: 7680×4320@240, or 8192×8192 (above the top level's picture size). Encoders here don't refuse them; some players may not play them. The level limits don't affect 5120×1440@240 (1.77 G samples/s, within 4.28 G).
- **Estimator**: it already works in megapixel-frames × fps (time) and W·H·fps·bpp (size), so 120/240 fps and ultrawide sizes scale without recalibration. Only the encoder choice passed to it changed.
- **Per-fps assumptions** (transition joins, text/layer timing, background timelines, part splitting) all take fps as a parameter. Nothing hard-codes 30/60; the 240 fps export with a wipe confirms it. The preview plays at the display's pace: at 144/240 it shows what the screen can refresh and skips the rest (export unaffected). There is no separate dropped-frame indicator.
- I did not update HANDOFF/CHECKLIST: TASK.md doesn't say the step completes a stage. I also didn't consult `qa-engineer`, since TASK.md didn't ask for it.

## In-app checks
Isolated instance (`%TEMP%\mm-c\data`), RTX 4080 with NVENC verified.
- t24-01: picking "Ultrawide 32:9 (5120×1440)" in Export settings (Advanced) works. The groups are listed, and FPS offers 24–240. The stage is 636×179 (ratio 3.556) inside a 636×214 area, so it is letterboxed. The layout editor opens with 2 boxes, and a corner drag gives a custom layout inside 5120×1440. **pass**: `planning/app/shots/t24-01-ultrawide-layout.png` (a "recovered autosave" banner overlaps the top of that one).
- t24-02: Reset layout brings back the built-in `auto-grid(2)`, whose boxes span the whole 32:9 stage; Done closes the editor. **pass**: `planning/app/shots/t24-02-ultrawide-preview.png`
- t24-03: in the Export dialog, MP4 · H.264 at 5120×1440 on NVENC shows "H.264 on NVIDIA NVENC goes up to 4,096 … Choose an HEVC or AV1 format …, or encode this export on the CPU (slower)", and Export is disabled. Ticking the CPU box enables it. HEVC clears the message. Custom width 5121 shows the even-number message and leaves the size alone; 3440×1440 typed is applied. **pass**: `planning/app/shots/t24-03-h264-limit.png`
- t24-04: two 2-second exports (1–3 s, radial wipe at 2 s) at 5120×1440 in MP4 · HEVC through the job queue. Clips ran on the CPU (x264), final encode on NVENC HEVC. FFprobe (via Split/Trim's probe):
  - 60 fps: hevc 5120×1440 @60, 120 frames, 2.0 s, in 21 s.
  - 240 fps: hevc 5120×1440 @240, 480 frames, 2.0 s, in 145 s.
  - **pass**: `planning/app/shots/t24-04-export-hevc.png`
- t24-05: the 240 fps file decoded in the app. Frames 1/240 s apart during the wipe differ (mean diff 1.69 / 1.51 / 0.60 / 1.36), while two frames in a still stretch are identical (0). **pass**: `planning/app/shots/t24-05-motion-240.png` (strip of wipe frames at the top)

## Manual checks needed
- On the G9 (5120×1440, 240 Hz): play the 240 fps export full-screen and judge how smooth it looks; check the preview at 120/240 fps in the app.
- Setup wizard (Outputs step): check the picker and custom fields look right. It wasn't driven in-app; it uses the same component as Settings.
- If you have an AMD or Intel GPU: H.264 at 4096×2160 on AMF/QSV (the 4096 limit is taken from documentation).

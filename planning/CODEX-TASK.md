## STATE (updated 2026-11-18 by claude-opus)
Last commit: 991e66dd3 (before this task's commit)
Done: cp1 group heading/divider, cp2 state shots, cp3 layer names, cp4 Ctrl K focus, cp5 Tab walk, cp6 help shots + build + harness 48/48 both sizes
Next action: none (task done; manager SIGNOFF from planning/reports/FIX-R14-modulation-video-b-review.md)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-R14-modulation-video-b-review
Release: 1.6.16
Lane: A
Size: small
Depends: UIREVIEW-R14-modulation-video-b
Overlap-ok: yes (manager 18:24: 1.6.16)
Owns: src/renderer/src/components/music/modulatePicture.tsx, src/renderer/src/components/music/modulation.css, src/renderer/src/components/music/Mixer.tsx (music.modulatePicture handler only), src/renderer/src/components/music/modulationPanel.tsx (focus target only), planning/app/checks/r14-modulation-video.mjs, planning/app/shots/r14-modulation-video-*, docs/help/music-video/music-driven-visuals.md + its images, test/modulationVideo*.test.ts, planning/reports/FIX-R14-modulation-video-b-review.md, planning/CODEX-REPORT.md, planning/CODEX-LOG.md
Must-not-touch: src/shared/music/visualModTrack.ts, src/main/visualModExport.ts, src/renderer/src/preview/visualModPreview.ts (preview/export parity code), native/, any baseline, planning/reports/fidelity/SIGNOFF.md, stable checkout/data

# Goal
Fix the findings of planning/reports/UIREVIEW-R14-modulation-video-b.md (verdict FAIL: 2 medium, low items) for the Labs "Modulate picture" section in the Music Video Modulation dialog. No board: match the EP-2 Modulation dialog and docs/spec/ux-guidelines.md. Per the review-loop cap there is NO second UIREVIEW; the manager signs off from your report.

## Platform fit
Reuses: shared `Notice`, `Select`, `Slider`, `Button`, `mod-target` row layout, design tokens (spacing/border tokens only, no raw colours). Registers: nothing new (music.modulatePicture already registered). Specialised: none. New shared pattern: no.

## Checkpoints
1. **Medium #1 â€” picture group boundary.** The picture part of each card becomes a visibly separate group: a divider (border token) + spacing above `.mod-picture`, and a small heading "Modulate picture" (or "Picture") ABOVE its rows; the picker under the rows keeps a short label (e.g. "Add" picker labelled by the heading via aria-labelledby, no duplicated text). Audio rows / "Modulate" picker unchanged.
   Done when: re-shoot mirage, light, hc at 100 % and 150 % (1366Ã—768) and Read them: heading â†’ picture rows â†’ picker, divider visible in all three; no extra paragraph text.
2. **Medium #2 â€” state evidence.** Extend planning/app/checks/r14-modulation-video.mjs with review shots of (a) the switched-off LFO card's "Picture Â· Blur" row + "Switched off." notice, (b) the Audio follower card's notice, (c) an empty card ("Choose a picture settingâ€¦"), each scrolled into view, in mirage, light and hc at 100 % and 150 %. Done when: shots exist, you Read every one and list in the report that each notice is readable, boxed and inside its card.
3. **Low #3 â€” "Layer p1".** Row name shows the layer's user-facing name when the project has one (the panel/track name shown in the timeline), else "Layer <n>" (1-based), never the raw id. Done when: unit test or harness assert on the row name; shot re-read.
4. **Low #4 â€” Ctrl K lands on the picture picker.** `music.modulatePicture` opens Modulation and scrolls to + focuses the first card's picture picker (if there are no modulators, focus the Type select so the next step is "Add modulator"). "Modulationâ€¦" keeps its current behaviour. Done when: harness asserts document.activeElement is the picture picker after the Ctrl K run.
5. **Low #5 + keyboard.** Harness: one Tab walk through a picture row (Depth â†’ Response â†’ Remove) asserting focus order; optional Preview shot pair (beat 0 vs beat 1) showing the picture fade. Done when: assertions pass at 1366Ã—768 and 1440Ã—900.
6. Update docs/help/music-video/music-driven-visuals.md screenshots if the section look changed (`npm run help:shot -- <src> <dst>`). `npm run typecheck`, the touched tests, `npm run build`, harness via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs 1366x768` and `1440x900`; full `npm test` before the last commit (CSS change rule). Report with a before/after table per finding; Status: done.

## Manager decisions (made by the reviewer)
- Findings 6â€“8 of the review (150 % outer-body scroll hiding Type/Add modulator, Studio/Hardware skins identical in dialogs, "On" toggle label) are pre-existing EP-2/skin behaviour: out of scope here.
- Single video layers stay "not drawn yet" (0200a4bb draws them); only the name shown changes in #3.
- No second UIREVIEW (review-loop cap); manager signs off from the report.

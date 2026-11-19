## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) cp2 Preview lane modulation (cp1 = fa7dea845)
Done: cp1, cp2 (code + unit test; its harness shot pair is taken in the cp3 harness run)
Next action: cp3 UI: lane targets in modulatePicture.tsx, drop the single-layer notice for p1.., extend planning/app/checks/r14-modulation-video.mjs (lane shot pair frame A vs B + themes).
Failing: none
Files in progress (uncommitted): none (dirty planning/app/shots/*, planning/CODEX-TASK.md history etc. from other sessions are not this task's)

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-modulation-video-c
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-modulation-video-b, FIX-ffmpeg-graph-file-option
Owns: src/shared/music/visualMod*, src/main/visualModExport.ts, src/main/sceneGraph.ts (lane apply point only), src/renderer/src/preview/visualModPreview.ts, src/renderer/src/preview/engine.ts (paintShot apply point only), src/renderer/src/components/music/modulatePicture.tsx, test/**/modulationVideo*, docs/help/music-video/music-driven-visuals.md, planning/app/checks/r14-modulation-video.mjs, planning/app/shots/r14-modulation-video-*, planning/reports/R14-modulation-video-c.md
Must-not-touch: stable checkout/data; runner/release scripts; RT audio thread code; GPL without owner review; project format (the stored binding list is unchanged)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts test/modulationVideoParity.test.ts; full npm test + build before the last commit
Placed-from: R14-modulation-video-b (claude-opus, follow-up per CURRENT-RULES "Finishing a task")

# Goal
R14-modulation-video-b ships music-driven modulation of the WHOLE picture (layer `output`) in Preview and export, behind Labs `labs.pictureModulation`. Bindings on a single video layer are stored and validated but not drawn (notice VISUAL_LAYER_NOTICE). Make a binding on a panel lane (ScenePanel id `p1`, `p2`, ... â€” the same lane id in every scene) move that lane's picture, in Preview and export, with the same keys.
Read planning/reports/R14-modulation-video-b.md first (design: shared/music/visualModTrack.ts thins `prepareVisualModulation(...).at(frame)` into keyframes; Preview samples them with visualModAt, export uses kfExpr/visualChain of the same keys).

## Checkpoints
1. Export: in sceneGraphRaw (src/main/sceneGraph.ts, per lane, before the lane is overlaid at its rectangle) apply the lane's keys with the scene's start frame as time offset (keys shifted by -sceneStart seconds, or `t + sceneStart` in the expressions), size = the lane rectangle. Scene composite cache keys (sceneKeyOf) must change with the keys. Done when a parity test (lane value in Preview == export expression on N frames across two scenes, incl. past the song end) PASSES and a real FFmpeg render of one lane follows a step modulator.
2. Preview: in engine.paintShot combine the lane's modulation with the clip's own keyframes for that lane's PanelPaint (position adds, scale and opacity multiply, rotation adds; colour/blur as a canvas filter on the cell). Done when a unit test of the combine rule PASSES and the harness shows the lane moving (one shot pair, frame A vs frame B).
3. UI: offer the timeline's lanes ("Picture", "Lane 1 Â· Main", ...) as targets in Modulate picture; the single-layer notice disappears for lanes that are drawn. Harness r14-modulation-video.mjs extended; 7 themes at 100/150 %, 1366x768 + 1440x900.
4. Help page updated (lanes, limits), COVERAGE row updated.

## Manager decisions (made by claude-opus in R14-modulation-video-b)
- Lane ids are ScenePanel ids (stable across scenes); overlay Layer ids are a later step.
- The whole-picture pass stays after overlays and texts; lanes are moved before they are laid into the scene, so a lane binding and a whole-picture binding compose.
- Keys stay thinned per frame with VISUAL_MOD_TOLERANCE; blur stays a hold track (sendcmd + gblur) in export.
- Audio followers stay out for pictures until an engine-side envelope feed exists.

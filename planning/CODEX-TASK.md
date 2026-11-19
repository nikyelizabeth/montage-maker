## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) 1.6.16 musicvideo: R14-modulation-video-b cp3 Labs "Modulate picture" UI + Ctrl K
Done: cp1 (bc58483ed), cp2 (0491bfd4d), cp3
Next action: cp4 — help page docs/help/music-video/music-driven-visuals.md (replace stub) with harness shots (npm run help:shot), COVERAGE + OFFLINE-INDEX + offline help regen; full npm test; report; queue FIX ffmpeg graph-file option + UIREVIEW already queued (4001b1).
Notes: cp2 applies the `output` layer only (shared/music/visualModTrack.ts; main/visualModExport.ts wraps the OverlayPlan in render.ts; renderer/preview/visualModPreview.ts after texts in engine.render). Pre-existing bug found: FFmpeg in vendor refuses `-filter_complex_script` (src/main/ffmpeg.ts:61, sealedOutput.ts:114, scratch.ts:270) -> needs `-/filter_complex`; follow-up FIX task to queue.
Failing: none (modulationVideo 11/11, modulationVideoParity 6/6, typecheck clean, lint:boundaries ok)
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-modulation-video-b
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-modulation-video
Overlap-ok: yes (manager 18:24: 1.6.16)
Owns: src/shared/music/model.ts (setVisualModulation command only), src/shared/**/visualMod*, src/renderer/**/combined/**/modulat*, the Music Video preview compositor apply point, the export filter-graph apply point, test/**/modulationVideo*, docs/help/music-video/music-driven-visuals.md, docs/help/COVERAGE.md, docs/help/OFFLINE-INDEX.md, planning/app/checks/r14-modulation-video.mjs, planning/app/shots/r14-modulation-video-*, planning/reports/R14-modulation-video-b.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL without owner review; RT audio thread code
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/modulationVideo.test.ts (+ the new parity test); full npm test + build before last commit
Placed-from: R14-modulation-video (claude-opus, follow-up per CURRENT-RULES "Finishing a task")
Cursor-suitable: no

# Goal
Make music-driven visual modulation usable: the pure model from R14-modulation-video (src/shared/music/visualModulation.ts, commit 88a5359: VISUAL_PROPS, VisualModBinding, visualModulationProblem, readVisualModulation, prepareVisualModulation(section, fps, sync).at(frame)) is read by preview and export and edited through a UI behind Labs. Read planning/reports/R14-modulation-video.md first.

## Checkpoints
1. `setVisualModulation` music command (one undo step; validates with visualModulationProblem; empty list removes the key; unknown data kept). Done when a model test PASSES.
2. Preview + export read prepareVisualModulation(...).at(frame) per frame and apply opacity/scale/position/rotation/brightness/contrast/saturation/blur to the bound layer (or output). Done when a parity test (preview value == export filter value on N frames, incl. past song end) PASSES; video-only projects never start the audio service.
3. UI behind a Labs flag: "Modulate picture" in the Modulation dialog / clip inspector using shared components and tokens, registered as a Ctrl K command; notices (missing modulator, audio follower unsupported, switched off, empty song) shown. Done when the harness check passes at 1366x768 and 1440x900 in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 100% and 150%.
4. Help page docs/help/music-video/music-driven-visuals.md (replace the "Not available yet" stub) with real harness shots, COVERAGE + offline help index updated. Done when COVERAGE lists the page as covered.

Commit after each validated checkpoint: "1.6.16 musicvideo: R14-modulation-video-b cpN ... (<Agent>)".

## Platform fit
- Reuses: EP-2 modulators + prepareModulator, transport contract (videoFrameToMusicSample), shared dialog/inspector components, command registry.
- Registers: one Ctrl K command, one Labs flag.
- Specialised: none.
- Tests: model, parity, harness.
- New shared pattern: no.

## Manager decisions (already made by claude-opus in R14-modulation-video)
- Bindings live on the music section next to `modulators` (optional, additive field `visualModulation`); no second store.
- Neutral value per property is the centre when `base` is absent (depth 0 = unchanged picture).
- Bindings use the audio point cap (MOD_LANE_POINTS) so pictures react to exactly what the audio hears.
- Audio follower for pictures stays out until an engine-side envelope feed exists (notice explains); never read the live audio signal in the renderer.
- Feature ships dark (Labs) until checkpoint 4 is done.

Status: done
## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-blur-frame-model-pack-frame-path)
Done: cp1 tracker worker + live:track handler, cp2 renderer proxy wired to LiveEffectsHost, cp3 help page
Next action: follow-up 1200cca takes the real harness screenshot with the model installed and measures the worker.
Failing: none
Files in progress (uncommitted): none
Overlap-ok: yes
Model: sonnet
Id: LIVE-blur-frame-model-pack-frame-path
Release: 1.7.0
Lane: A
Size: medium
Depends: LIVE-blur-frame-model-pack-wiring
Owns: src/main/index/yunetProvider.ts, src/main/index.ts (live tracker IPC only), src/preload/index.ts (live tracker channel only), src/renderer/src/components/live/LiveWorkspace.tsx, docs/help/live/*, test/live-yunet-provider.test.ts
Must-not-touch: encryption, key vault, RT audio, export defaults

## Goal
Connect the verified YuNet provider (`createYunetProvider`, done) to the Live preview frame path so auto-framing actually follows a face.

## Manager decisions (already made)
- Frames never leave the machine; the tracker runs in the index utilityProcess (no frame-path blocking: renderer sends a downscaled 320px RGBA frame at most ~5 Hz and keeps the last box; timeout falls back to the held framing, as LiveEffectsHost already does).
- A new IPC channel (frames to the index process, SubjectBox back) is a new surface: consult `senior-engineer` once for the design before implementing; protected sources are never sent unless the existing protected-media rules allow it (default: not sent, notice shown).
- Segmentation stays deferred.

## Checkpoints
1. Index-process handler: `live:track` request {rgba, w, h} -> SubjectBox | null using `createYunetProvider`; null when the model is missing. Done when a unit test with the fake ort returns a box and a missing model returns null.
2. Preload + renderer proxy LiveTracker passed to `new LiveEffectsHost({ tracker })` (replace `tracker: null`); Done when live-blur-effects + live-framing tests pass and typecheck is clean.
3. One real harness screenshot of Auto-framing with the model installed (label "hardware unverified" for real-camera accuracy), help page update, report, STATE, log.

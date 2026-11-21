## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (CAP-audio-tracks-open IPC channel capture:audio-open)
Done: cp1+cp2 logic (openCaptureAudio), IPC `capture:audio-open` + preload `capture.audioOpen` (flag-gated, id/studio validated), 20/20 capture tests pass, typecheck clean
Next action: renderer Open button (no capture Library UI exists in src/renderer yet; add when the capture UI lands or as a minimal Library row), harness screenshots + help update (cp3), then full npm test + build
Failing: none
Files in progress (uncommitted): none

Status: ready
Id: CAP-audio-tracks-open
Release: 1.6.23
Lane: A
Model: sonnet
Size: medium
Depends: CAP-audio-tracks
Owns: Video/Music Studio open path for capture audio tracks (reads `studioLayout`), src/shared/captureAudioTracks.ts, docs/help/capture/audio-tracks.md, tests
Must-not-touch: stable checkout/data; runner/release scripts; queues; real device capture unless planning/OWNER-PRESENT dated today
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-audio-tracks*.test.ts; full npm test + build before last commit

# Checkpoints
1. Open a capture's audio manifest in Video Studio as one lane per track with offsets; mixed lane muted. Done when a test with the synthetic fixture shows lanes intact.
2. Same in Music Studio. Done when its test passes.
3. Harness screenshot of both + help update; full npm test + build. Real WASAPI sources only if Owner-present.

# Manager decisions
Engine and manifest format are fixed by CAP-audio-tracks; do not change the format without a migration.

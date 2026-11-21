## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (CAP-audio-tracks-open: close-out)
Done: cp1+cp2 logic, IPC + preload, full npm test (6530 pass, 0 fail, 11 skipped) and build OK; Open button + screenshots split to queue/CAP-audio-tracks-openb-library-button.md
Next action: none (follow-up queued)
Failing: none
Files in progress (uncommitted): none

Status: done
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

Status: queued
Id: CAP-audio-tracks-openb
Release: 1.6.23
Lane: A
Model: sonnet
Size: small
Depends: CAP-audio-tracks-open, capture Library UI (a renderer surface listing finished captures)
Owns: src/renderer capture Library row for "Open audio tracks", docs/help/capture/audio-tracks.md, tests
Must-not-touch: stable checkout/data; runner/release scripts; queues; manifest format
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-audio-tracks*.test.ts; full npm test + build before last commit

# Checkpoints
1. Add an "Open audio tracks" action (Video Studio / Music Studio) to the capture Library row, calling `window.api.capture.audioOpen(id, studio, bpm?)` (IPC `capture:audio-open` already exists, flag-gated). Register the command via src/shared/commands.ts. Done when a renderer test shows the action only for captures with an audio manifest.
2. Harness screenshot of both studios with lanes; remove the "not connected yet" note from the help page. Done when the shot is in docs/help/capture/images and the page is truthful.

# Manager decisions
Decided: no Open button is added until a capture Library surface exists (CaptureRecordPanel has none); inventing a one-off list would break the shared-component rule. Manifest format unchanged.

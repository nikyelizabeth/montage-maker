# Task

Status: queued
Model: sonnet
Id: 3511y9c-FIX-QA-music-engine-state
Release: 1.6.10
Lane: A
Size: small
Depends: QA-1.6.10b
Owns: scripts/qa-ui, planning/app/qa-ui-harness.mjs, test/ui/baselines (music rows only), planning/reports/
Must-not-touch: stable 1.2.0, product CSS, health baseline

## Goal
The qa:ui music rows (music-light/mirage at 1366x768@100/@150, region x11-243 y88-742) fail at 0.36-0.44% because the baseline was shot with the audio engine unavailable ("Audio: unavailable. engine stopped", transport disabled, no meter) while this machine's native engine is ready. Make the music rows independent of the machine's engine state.

## Checkpoints
1. Pin the engine state in the harness for the music rows (e.g. harness env that disables the native service, or shoot with it ready and refresh). Done when: two consecutive `npm run qa:ui -- --only=1366x768@100` runs give identical music rows.
2. If baselines must change, refresh only the music rows with the stated cause, then `node planning/app/restore-baselines.mjs` for the rest. Done when: pr matrix has 0 fail on music rows and test/ui/baselines has no stray diffs.

## Manager decisions
- No threshold change; no product change; the diff is engine state, not rendering.

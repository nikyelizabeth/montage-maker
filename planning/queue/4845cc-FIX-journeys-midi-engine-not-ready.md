Status: queued
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-journeys-midi-engine-not-ready
Release: 1.6.19
Lane: A
Size: small
Depends: FIX-QA-1.6.19
Owns: planning/reports/FIX-journeys-midi-engine-not-ready.md, scripts/journeys.mjs (only if the cause is the check itself), docs/journeys/results
Must-not-touch: stable checkout/data, runner files, encryption/keys code
Tests: npm run typecheck; npm run journeys
Patent: none known

## Goal
`npm run journeys` (FIX-QA-1.6.19 cp4 run) shows J1 stage 2 and 3 regressed: "Record MIDI enabled" and "MIDI recording started" fail with label "The audio engine is not ready", and the dependent checks (Ctrl+A, piano-roll edit, saved song content) fail. Audio recording and mix exports pass in the same run.

## Checkpoints
1. Find why the MIDI path reports the engine not ready (is `native/audio-service/build/Release` current? is the wait before the check too short? did a recent commit change MIDI arming?). Done when the cause is named with real output.
2. Fix it (no weakening of the check); done when `npm run journeys` shows no REGRESSION line.

## Manager decisions
- Nothing here needs the owner. Never quarantine the check.

# Task

Status: queued
Model: haiku
Id: DAW-D7
Release: 1.6.7 DAW MIDI and instruments

## Goal
Chord pads scale lock and arpeggiator. Implement scale/key/chord tools and MU-3 pads, inversions/voicing, input scale lock/fold, chord progressions, note transforms and arpeggiator through validated MIDI operations. Actual audition only when D8 scheduler exists.

Dependencies: D0 D2 D4 D6. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Scale/key/chord tools, arpeggiators, quantization, humanize, swing/groove templates, note transforms, MIDI effects, drum maps, chord progressions, pattern clips and clip consolidation.
MU-3 Chord pads and scale lock: play chords from single keys/pads (chord sets per key, inversions, voicing), scale lock/fold for MIDI input and the piano roll; works with the 1.6.7 scale/chord tools.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
key/scale/chord fixtures; all notes off; one undo; keyboard pad accessibility. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

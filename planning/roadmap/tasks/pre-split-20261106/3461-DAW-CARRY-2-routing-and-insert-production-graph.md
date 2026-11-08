# Task

Status: queued
Model: sonnet
Id: DAW-CARRY-2
Release: 1.6.7 DAW MIDI and instruments

## Goal
Routing and insert production graph. Complete C7/C8/C13 existing graph/core integration: bus/aux/send/output graph, matrices, folder gain, native insert chain parameter updates and render parity. Keep UI hidden until actual graph output passes; reject cycles and incomplete mixes; preserve saved fields.

Dependencies: existing mixOrder/trackOutput/inserts; channel layouts. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Mixer with channel strips, fader, pan/balance, stereo/mono, track groups, folders, gain staging, phase/polarity, meter bridges, channel labels/colors, sends, returns, subgroups, pre/post-fader sends, sidechain inputs, routing matrix, VCA-style group controls, macros, and master output.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
native impulse/reference routing/insert tests; cycles; no dropped channels; protected input parity; undo. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

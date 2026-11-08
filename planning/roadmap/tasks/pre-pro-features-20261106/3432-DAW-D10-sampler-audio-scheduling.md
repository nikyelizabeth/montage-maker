# Task

Status: queued
Model: sonnet
Id: DAW-D10
Release: 1.6.8 DAW MIDI and instruments

## Goal
Sampler audio scheduling. Real sampler in existing native graph using existing protected audio reader/pump; pitch/envelope and sample starts; bounded page streaming, cache ownership, underruns explicit; no protected plaintext decode files.

Dependencies: D0 D1 D8. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.8, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Multisample mapping, velocity layers, round-robin, envelopes, pitch/time modification, and sampler patch import/export where licensing permits.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
bit-exact unity samples; pitch/envelope tolerances; page boundaries; protected temp scan; native render parity. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

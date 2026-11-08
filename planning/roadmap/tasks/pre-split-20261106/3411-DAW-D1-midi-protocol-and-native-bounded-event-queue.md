# Task

Status: queued
Model: sonnet
Id: DAW-D1
Release: 1.6.7 DAW MIDI and instruments

## Goal
MIDI protocol and native bounded event queue. Add negotiated validated MIDI messages/events to the existing audio-service protocol. Bounded sample-offset scheduling; never block/allocate/IPC in audio callback; overflow stops recording with recoverable state. Keep video-only service lazy.

Dependencies: audioProtocol/native service. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Native low-latency real-time audio engine with reliable scheduling, audio and MIDI device management, block processing, plugin graphs and offline rendering; UI runs as a client and must not block the audio thread.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
protocol fuzz/range/size fixtures; queue flood/overflow; sample offsets at block boundaries. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

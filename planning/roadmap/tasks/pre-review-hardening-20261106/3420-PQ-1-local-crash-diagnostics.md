# Task

Status: queued
Model: sonnet
Id: PQ-1
Release: 1.6.7 DAW MIDI and instruments

## Goal
Local crash diagnostics. Implement complete PQ-1 using Electron/native local crash reporting, capped/redacted logs, encryption/content-free protected data, reviewable ZIP, next-launch recovery notice and zero network. Raw dumps may contain secrets: do not persist unencrypted protected-profile dumps; choose content-free reports unless encrypted before any persistence is guaranteed.

Dependencies: existing hardware/job/security context. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
PQ-1 CRASH REPORTING AND DIAGNOSTICS (release 1.6.7)
- Capture crashes locally for the main process, renderers and mm-audio-service (Electron crashReporter with uploadToServer false; native minidump/crash handler for the audio service; uncaught JS errors and unhandled rejections logged).
- Rotating local logs with size caps; log levels; no media content, file contents, project text, stream keys, API keys or tokens in logs (redaction tests).
- Protected (encrypted) profiles: logs/crash data for that profile are encrypted or contain no identifying paths/names; Private Browsing writes nothing that identifies visited pages or media.
- "Report a problem" (Help menu): builds a diagnostics bundle (app/OS/GPU/audio-device versions, recent logs, crash dumps, hardware.ts capability register) into a .zip the user saves and reviews; shows exactly what is inside before saving. Nothing is uploaded automatically. No server, no telemetry, no analytics; a send endpoint is a later owner decision (listed in 1.9, never bought).
- After a crash, next launch shows a calm notice: what happened, recovery status of projects/recordings, "Save diagnostics report".
- Acceptance: forced crash in each process produces a local report; redaction tests pass; protected-profile test proves no plaintext names/paths; no network traffic from this feature (test).


This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
forced main/renderer/service crash; redaction; protected disk scan; zero network. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

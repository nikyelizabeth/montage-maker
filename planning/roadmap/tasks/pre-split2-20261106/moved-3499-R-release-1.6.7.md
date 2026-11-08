# Task

Status: queued
Model: haiku
Id: R-1.6.7
Kind: release
Version: 1.6.7

## Goal
Latest QA must be Result done with no critical/high open and prep committed. From planning invoke powershell -NoProfile -ExecutionPolicy Bypass -File .\\release-auto.ps1 -Version 1.6.7 only. Never publish/push/tag by hand; never skip script checks. Copy release-result to report and log. If stable session running preserve it and continue independent work safely.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

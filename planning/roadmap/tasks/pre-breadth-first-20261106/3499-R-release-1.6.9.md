# Task

Status: queued
Model: haiku
Id: R-1.6.9
Kind: release
Version: 1.6.9

## Goal
Latest QA must be Result done with no critical/high open and prep committed. From planning invoke powershell -NoProfile -ExecutionPolicy Bypass -File .\\release-auto.ps1 -Version 1.6.9 only. Never publish/push/tag by hand; never skip script checks. Copy release-result to report and log. If stable session running preserve it and continue independent work safely.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.9 = patterns and arrangement regions (D14), standard MIDI import/export (D15), freeze/bounce (D16), song format + stem export (D17), CARRY-5 detached music panels, PQ-3 i18n foundation, PQ-5 three-platform CI, PQ-6 send feedback, PQ-7 demo project, D18 complete music journey 1 and hardening. What's new to try: arrange whole songs, MIDI files, stems, Send feedback. Gate/review ONLY the tasks of this release (3450-3460); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

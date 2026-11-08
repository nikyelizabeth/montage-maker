# Task

Status: queued
Model: sonnet
Id: DAW-D18
Release: 1.6.7 DAW MIDI and instruments

## Goal
Complete music journey and hardening. Run full section0D journey1 and applicable2/5/6/7 using real MIDI instrument/audio edits, mix, all promised formats/stems and Music Studio restart. Fix high issues or write targeted follow-ups before QA; performance metrics and feature-matrix honesty.

Dependencies: all D/CARRY/MX/MU; PQ foundation. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.7, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
1. First launch -> choose New Music Project -> choose input/interface/instrument -> record MIDI and audio -> edit Piano Roll -> mix and export WAV/FLAC/MP3 and stems -> close app -> reopen directly into Music Studio with all edits, devices, panels and plugins restored appropriately. No video creation required.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
in-app music song end-to-end; deterministic native null MIDI; busy UI capture soak; encrypted/decoy; device/OS matrix. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.

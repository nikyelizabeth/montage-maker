## STATE (updated 2026-11-09 by claude)
Last commit: see git log (DAW-D17 formats)
Done: cp1 AIFF/FLAC/MP3 + title tag, help, matrix, MAP
Next action: stems moved to queue/3459b-DAW-D17b-stem-export.md; nothing left in this task
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D17
Release: 1.6.9 DAW MIDI and instruments

## Goal
Song format and stem export. Extend real mix jobs for WAV/FLAC/MP3 and stems only after bundled encoder licence/format capability review; deterministic source timing, no fake codec claim; all outputs encrypted for protected domains and originals retained.

Dependencies: D8 D10 D16. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Export WAV, FLAC, AIFF, MP3 and other properly licensed formats; set metadata and preserve project sample-rate/timebase semantics.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
decode/render parity and channel layout; metadata/timing; cancel/ENOSPC; stem sum; protected plaintext scan. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

Visual targets (manager 19:52 PT): planning/designs/concept/INDEX.md (ExportV2 Stems tab, MixerV2 frozen badge). Covers the gap-fill items from roadmap/ADDENDUM-GAPS-2026-11-07.md (3554k was a duplicate and is superseded).

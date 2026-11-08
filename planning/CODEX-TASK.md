## STATE (updated 2026-11-08 by claude)
Last commit: see git log (1.6.9 DAW: DAW-D15 cp1 ...)
Done: cp1 pure SMF codec src/shared/music/smf.ts + test/smf.test.ts (7/7), MAP regenerated
Next action: none here; wiring/UI/help continues in queue 3450b DAW-D15b
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D15
Release: 1.6.9 DAW MIDI and instruments

## Goal
Standard MIDI import and export. Bounded SMF parser/writer preserving tempo maps, names, controllers and format-supported event order. Explicit unsupported SMPTE/format messages; no silent dropping. File IO via existing jobs/dialogs and protected import policy.

Dependencies: D0 D5. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Import/export standard MIDI files with tempo maps, track names and controller data preserved where the format allows.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
known SMF fixtures; malformed/truncated/hostile files; round-trip tempo/names/CC; encrypted scan. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

Visual targets (manager 19:52 PT): planning/designs/concept/INDEX.md (ExportV2 Stems tab, MixerV2 frozen badge). Covers the gap-fill items from roadmap/ADDENDUM-GAPS-2026-11-07.md (3554k was a duplicate and is superseded).

## STATE (updated 2026-11-09T10:00 by claude-opus)
Last commit: b65e7cab CP3 Piano roll in its own window
Done: CP1 8369f03d intent allowlist; CP2 dfc495db Music mixer pop-out; CP3 b65e7cab Piano roll pop-out; report planning/reports/DAW-CARRY-5.md (partial); follow-up 3454b + UI review 34541 queued
Next action: none in this task (Status done, Result partial); next is 34541-UIREVIEW-DAW-CARRY-5 then 3454b
Failing: test/ui/qaUi.test.ts "controls ... allowlist" RenderMixDialog.tsx 6 raw controls > 4 (pre-existing from baa62900, not this task)
Files in progress (uncommitted): none

# Task

Status: done
Output: 8369f03d, dfc495db, b65e7cab (+ report commit)
Model: opus
Agents: claude-opus
Id: DAW-CARRY-5
Release: 1.6.9 DAW MIDI and instruments

## Goal
Detached music panels and layouts. Implement actual Arrangement/Mixer/Piano Roll view bodies through existing replica/intents/window registry; strict role allowlists; enable only functioning bodies; no project/path leak on lock/decoy/Private states; restore/dock/focus/disconnected display.

Dependencies: D4 D14; existing transport example. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

D4a retained acceptance (2026-11-06): D4's docked data editor is implemented at4d331f8; full detached-host acceptance remains here, not complete. Read docs/spec/2026-11-06-piano-roll.md and DAW-D4 report. workspace future kinds remain disabled and ViewApp has no PianoRoll body. Do not directly import its editor-store writer into viewReplica or expose a blank future kind. Adapt through existing validated editor intents with authoritative document serial/current clip rejection, shared selection/Inspector/one undo and focused-key/native-button parity. Preserve unknown note/controller data and protected save/reopen; test lock/decoy/Private closure/path nonleak, dock/focus/layout restore/disconnected-display and appropriate hardware/screen-reader limits. All original D4/this task acceptance remains; do not discard it because data editing passes.

## Authoritative acceptance (copied from approved addenda)
- Create first-class MUSIC STUDIO, VIDEO/MONTAGE STUDIO and COMBINED PRODUCTION workspace presets, plus user-saved/custom layouts using the EXISTING detachable panel/window system. Native MIDI editor, Mixer, Audio Editor and Plugin Browser should dock/undock/restore as expected and cooperate with multiple monitors, intelligent placement, display changes and cross-platform window management.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
in-app editor/view parity and keyboard intents; lock/decoy closure; saved layouts; hardware untested labelled. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

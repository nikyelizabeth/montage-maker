## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit, see git log) 1.6.8 DAW: MX-1 cp1 native per-track post-fader peak/RMS
Done: cp1 native per-track meters (RtEngine MeterRec ring per slot, Controller::takeMeters, "tracks" array in the 100 ms meters event; rt test testTrackMeters within 0.1 dB at block 64/480/1024; mm-rt-test ALL PASSED, test:native 50/50)
Next action: cp2 pass tracks[] through src/main/audioIpc.ts audio:meters, store per-track level with peak hold + clip latch (click resets) and draw strip meters in Mixer.tsx TrackStrip; then cp3 editable name/colour/icon, cp4 record-arm/input picker, cp5 value entry (dbl-click reset, Ctrl fine drag, wheel, type value), cp6 narrow/wide/show-hide/folders, cp7 help + 1280x800/4K harness.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: MX-1
Release: 1.6.8 DAW MIDI and instruments

## Goal
Mixer strip basics. Implement the approved MX-1 list without inert controls; reuse existing strips/meters/track data. Native meter RMS and accurate peak/clip reset only through RT-safe reports; editable labels/colours/icons, record-arm/input, exact/fine/reset/wheel values, narrow/wide/filter/folders.

Dependencies: CARRY-2. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.8, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
MX-1 Mixer strip basics: per-channel peak/RMS meters with peak hold and clip indicator (reset on click); channel names, colours and icons synced with tracks and editable in the mixer; record-arm and input picker on each strip; double-click resets to default, Ctrl/Cmd-drag fine adjust, wheel nudge, type an exact value; narrow/wide mixer views, show/hide tracks, folder tracks. Acceptance: meters match an offline reference within 0.1 dB on fixtures; UI checks at 1280x800 and 4K; keyboard accessible.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
offline-reference peak/RMS within 0.1dB; keyboard; in-app1280x800 and4K. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

Depends also on MX-0 (3437z, mix engine foundations): use its smoothing, click-free switching and guards; do not reimplement.

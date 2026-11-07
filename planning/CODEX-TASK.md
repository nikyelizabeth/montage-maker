## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (DAW-CARRY-4 cp1)
Done: cp1 main IPC `audio:derive:clips` + preload `audio.derive.clips` + Inspector Reverse/Consolidate/Bounce buttons (DerivedAudioActions.tsx), real-engine native test (reverse exact, consolidate/bounce = plan render, encrypted = plain bytes, no plaintext leftovers), help text in music/basics.md
Next action: follow-up 3436fb (harness screenshot + cancel/ENOSPC through the IPC + 3436e hand-offs); then done
Failing: none
Files in progress (uncommitted): none (pre-existing dirty paths planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, planning/queue/3435h5b-*, Testing/ were not committed by me)

# Task

Status: done
Model: sonnet
Id: DAW-CARRY-4
Release: 1.6.8 DAW MIDI and instruments

## Goal
Derived audio production actions. Wire C12 reverse/consolidate/bounce using actual native render and protected reader, jobs/cancel/recovery. Preserve originals and write new encrypted derived assets for protected content.

Dependencies: C12 helpers; D16. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.8, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
- Destructive operations must be explicit and backed up; default to nondestructive processing with undo and source preservation.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
real engine reverse/consolidate/bounce; exact ownership; ENOSPC/cancel; no plaintext source-derived scan. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

## Hand-off from DAW-CARRY-3 (3436e, qa-engineer findings, deferred)
- compToClips does not sort regions or clamp a region to its take's bounds (offset can go negative if a hand-edited file has a region before take.start); validation normally prevents it. Add a clamp + test.
- A track with a comp plays only the comp; there is no remove-comp op, so the user cannot return to the track's own clips. Add "Clear comp" (one undo step, "Clear comp") with help text.
- Several comps for one track: the first is played and edited (same rule in trackComp and pickTakeCommand); a UI to choose among comps is not built.
- sectionRefs omits the track's own clip media while a comp exists; a sync after removing the comp reloads it (fine) but add a test once Clear comp exists.
- Protected comp WAV content is not decoded in the harness (only .mmenc output, no plaintext marker, sync loaded); decode via the existing decrypt test path.
- Manual/untested: lock/unlock mid-playback with a comp, 64-track long-comp export responsiveness, listening check of a crossfade click.

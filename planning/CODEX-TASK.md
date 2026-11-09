## STATE (updated 2026-11-09 by claude)
Last commit: (this commit) 1.6.9 platform quality: PQ-7 demo project checkpoint 1-2
Done: PQ-7 cp1 (demo music section: Keys + Bass instrument tracks, eight-bar MIDI clips, built-in presets, pure + tested), PQ-7 cp2 (Help > What's new… command, dialog, Open demo project as an unsaved copy in Music Studio, help page, command map + UI inventory updated)
Next action: in-app harness check of Help > What's new > Open demo project (copy opens, original unchanged, Keys/Bass visible) and playback/render of the demo on the native service; then docs/feature matrix and final QA (see follow-up queue file)
Failing: npm test: only the pre-existing qaUi "controls ... RenderMixDialog.tsx: 6 raw controls, allowed 4" (not touched here)
Files in progress (uncommitted): none from this task

# Task

Status: ready
Model: haiku
Id: PQ-7
Release: 1.6.9 DAW MIDI and instruments

## Goal
Licence-clean release demo. Small generated/licence-clean demo showing implemented release features, reachable from Help Whats new, opened as a copy. Record asset licences, keep downloads optional/sizes shown, never claim unimplemented features.

Dependencies: implemented features; PQ-3. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
PQ-7 Demo project per release: each release ships one small licence-clean demo project (or an update to an existing one) that shows its new features, reachable from Help > What's new; built from generated or bundled licence-clean assets only.

This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
fresh profile opens copy; music playback/render; original/demo unchanged; no external media. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


RH-4 acceptance preservation: read applicable DAW-v2, AUDIO-MIXER, MUSIC-EXTRAS, PLATFORM-QUALITY, RELEASE-HYGIENE, MAINTAINABILITY, UX-SYSTEM, CREATOR-JOURNEYS and HELP-AND-CODECS addenda in planning/roadmap. These add acceptance, never replace original scope: real protected save/reopen, unchanged video-only engine behavior, native RT isolation, restore drills, truthful journey evidence, proportional checks and current help for exposed features. Scope stays the current release map; later features remain behind gates.

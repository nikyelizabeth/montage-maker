## STATE (updated 2026-11-07 by Claude)
Last commit: 2ac9c3e 1.6.7 MIDI: DAW-D3b cp4 stalled-native harness, recovery help page with real shot, handoff (Claude)
Done: security spot review (s1); 99/99 focused tests D1/D2/D4/D5/D8/D9/CARRY-2 (s2); qa-engineer run once and its blocker (flushForLock stopping) fixed (s3), see planning/reports/REVIEW-1.6.7.md
Next action: queue a test-gap follow-up from the report (6 items) before QA-1.6.7; optionally read D1/D2/D4/D5/D8/D9 diffs vs acceptance. Do not rerun qa-engineer.
Failing: none
Files in progress (uncommitted): none after the session-3 commit

# Task

Status: ready
Model: sonnet
Id: REVIEW-1.6.7

## Goal
Review every 1.6.7 commit and task against its copied authoritative acceptance, security first. Review all haiku task outputs. Use senior-engineer and qa-engineer per repository review instructions for architectural/security review, without parallel work on shared files. Audit native RT isolation, MIDI queue overflow/recovery, plugin boundary readiness, protected capture/derived/diagnostics/backups, old/new formats, changed-file i18n, honest UI availability and all C-stage carryovers. Fix small issues; queue larger fixes before QA. Verify no silent dropped requirements.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.7 = MIDI model (D0, done), MIDI protocol/devices/recording (D1-D3), piano roll + controller lanes/event list (D4-D5), built-in polyphonic synth + presets (D8-D9), 1.6.6 carry-overs CARRY-1 (protected take placement/input compensation) and CARRY-2 (routing/insert graph), PQ-1 local crash diagnostics, PQ-2 versioned documents/atomic migration/rolling backups. What's new to try: play and record MIDI with a built-in synth and edit it in the piano roll; safer projects with automatic backups. Gate/review ONLY the tasks of this release (D0 (done) and 3412-3423); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

# Task

Status: queued
Model: sonnet
Id: REVIEW-1.6.8

## Goal
Review every 1.6.8 commit and task against its copied authoritative acceptance, security first. Review all haiku task outputs. Use senior-engineer and qa-engineer per repository review instructions for architectural/security review, without parallel work on shared files. Audit native RT isolation, MIDI queue overflow/recovery, plugin boundary readiness, protected capture/derived/diagnostics/backups, old/new formats, changed-file i18n, honest UI availability and all C-stage carryovers. Fix small issues; queue larger fixes before QA. Verify no silent dropped requirements.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.8 = quantize/humanize/swing/groove (D6), chord pads/scale lock/arpeggiator (D7), sampler + multisample mapping (D10-D11), drum rack/step editor (D12), shared sample browser + slicing (D13), CARRY-3 audio clip edit controls/take lanes, CARRY-4 derived audio actions, MX-1 mixer strip basics, MX-3 clip gain, MX-4 pan law, MU-7 tuner/metronome. What's new to try: sampler, drum machine, chord pads, a proper mixer strip. Gate/review ONLY the tasks of this release (3430-3441); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

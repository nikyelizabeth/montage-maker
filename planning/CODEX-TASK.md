## STATE (updated 2026-11-10T16:00Z by claude-opus)
Last commit: 63d698d4 1.6.11 plugins: RH-2-plugin-security report, log, STATE, Status done
Done: cp0 gates (FFmpeg source asset READY; RT 128-frame bar met; no Release 1.6.9 items in queue/queue-b); cp1a MIDI import/export hardening (tempo/sig list caps, protection re-check after save dialog), stems protected sink + native RT ring review clean
Next action: cp1b apply senior-engineer main/preload security findings (agent running), then report + follow-ups
Failing: none known
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: REVIEW-1.6.9

## Goal
Review every 1.6.9 commit and task against its copied authoritative acceptance, security first. Review all haiku task outputs. Use senior-engineer and qa-engineer per repository review instructions for architectural/security review, without parallel work on shared files. Audit native RT isolation, MIDI queue overflow/recovery, plugin boundary readiness, protected capture/derived/diagnostics/backups, old/new formats, changed-file i18n, honest UI availability and all C-stage carryovers. Fix small issues; queue larger fixes before QA. Verify no silent dropped requirements.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.9 = patterns and arrangement regions (D14), standard MIDI import/export (D15), freeze/bounce (D16), song format + stem export (D17), CARRY-5 detached music panels, PQ-3 i18n foundation, PQ-5 three-platform CI, PQ-6 send feedback, PQ-7 demo project, D18 complete music journey 1 and hardening. What's new to try: arrange whole songs, MIDI files, stems, Send feedback. Gate/review ONLY the tasks of this release (3450-3460); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

## Manager gate (owner decision 2026-11-09 13:15, FFmpeg option A)
Release only if 3495f2 is done: shipped ffmpeg/ffprobe are our own build, notices updated, and the corresponding-source archive (path + SHA-256 in planning/reports/LEGAL-ffmpeg-source-asset.md) exists to attach to the release. If not done, park the release (planning/parked/A-ffmpeg-gpl.md) and tell the manager.

RT gate (manager 2026-11-09): confirm 3462f results in docs/benchmarks/pro-readiness-1.6.9.md â€” 128 frames 0 callback overruns/hour and <=2 misses/hour on an idle PC. If not met, it is a HIGH finding: do not pass review; queue the remaining fix.

Lane B (2026-11-09 15:08): 3465g and 3495f3 moved to queue-b (Cursor). Before reviewing, confirm both are merged into develop (merge-b APPROVED) â€” if not, wait/park, do not skip them.

Lane B (2026-11-09 15:25): 3495f1 and 3495f2 also moved to queue-b (Cursor). Confirm merged before review.

Release gate (owner O-5, 2026-11-09): the Combined reference production (planning/app/checks combined-e2e journey, report QA-combined-project-end-to-end-journey.md) is a gate for releases that ship Music Video as a flagship feature; record its result and the scorecard (planning/replan/SCORECARD.md when available) in the review/QA report.

Correction (owner revised direction 2026-11-09 22:57): private releases are NOT blocked by the Music Video reference-production gaps; record the 3462i result in the engineering-readiness scorecard. The gate applies to a future PUBLIC release only.

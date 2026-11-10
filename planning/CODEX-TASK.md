## STATE (updated 2026-11-10T21:20Z by claude)
Last commit: see git log (QA-1.6.9 partial report commit)
Done: typecheck, npm test, build, test:native, audit:release, drill:restore, drill:crash, bench:budgets, qa:ui pr
Next action: run 3497a-FIX-QA-1.6.9-qa-ui-baselines, then re-run QA as QA-1.6.9b (nightly matrix, in-app journeys, hardware untested)
Failing: qa:ui pr matrix FAIL, 88 blocking (see planning/reports/QA-1.6.9.md)
Files in progress (uncommitted): none

# Task

Status: done (partial; follow-up 3497a)
Model: sonnet
Id: QA-1.6.9

## Goal
Run typecheck, full npm test, build, build:native, test:native and all new native MIDI/instrument/render tests. Review section7 and full journeys0D1/2/5/6/7; actual audio+MIDI recording/editing/play/render and WAV/FLAC/MP3/stems; save/reopen into Music Studio with no video created; video-only audio-service lazy. Test tempo changes, busy renderer, disconnect/kill/lock/logout/quit recovery, encryption and plaintext disk scans, old1.6.6/atomic backed-up migration/newer-version refusal, profile/decoy/Private/detached privacy and layouts. Benchmark real workload with CPU/memory/xruns. Check MX-1 meter accuracy0.1dB and1280x800/4K keyboard; MX-3 gain parity; MX-4 all pan laws; MU-3 chords/scale and MU-7 tuner/count-in/routing. PQ-1 each-process local crash/redaction/zero network; PQ-2 backup rotation/restore/encryption/downgrade; PQ-3 new-string check/pseudo-locale; PQ-5 free CI platform builds/smoke; PQ-6 explicit optional screenshot/redacted local bundle/zero upload; PQ-7 licence-clean demo copy. Apply section7 criteria verbatim from docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt in report. No critical/high may remain; Result done only if release scope works. Missing hardware labelled untested unless hiding critical/high. All partial remainders explicit; no fake completion.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.9 = patterns and arrangement regions (D14), standard MIDI import/export (D15), freeze/bounce (D16), song format + stem export (D17), CARRY-5 detached music panels, PQ-3 i18n foundation, PQ-5 three-platform CI, PQ-6 send feedback, PQ-7 demo project, D18 complete music journey 1 and hardening. What's new to try: arrange whole songs, MIDI files, stems, Send feedback. Gate/review ONLY the tasks of this release (3450-3460); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

UI gate (owner 2026-11-07, UX-ui-qa-gate): run `npm run qa:ui` (full, not `--static`) and copy planning/reports/qa-ui-<version>.md into the QA report; a critical/high failure or untested high-severity check blocks the release. Baseline changes need `--update-baselines` in the same commit as the deliberate UI change.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): run `npm run audit:release` (PQ-8: block on unaddressed critical/high reachable in the shipped app) and `npm run bench:budgets` (PQ-9: block on regressions beyond tolerance unless justified with a queued follow-up). If either script does not exist yet in this release, record "not yet available" and do not block on it.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt RH-1): run `npm run drill:restore` and `npm run drill:crash` (fixed seeds) as release blockers once they exist (3421/3423 create them); a data-loss or corruption finding is a critical blocker.

All-themes gate (owner 2026-11-09 15:03 "make sure all themes work"): every theme â€” Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (and System following the OS) â€” must render correctly: readable text/contrast, no invisible or clipped controls, meters/waveforms/selection visible, focus rings visible. UI tasks: screenshot review in EVERY theme (not only Mirage/Light) before SIGNOFF. Release QA: run `npm run qa:ui -- --matrix=nightly` (all themes x 3 sizes x 2 scales) serially; any theme failure is HIGH.

Release gate (owner O-5, 2026-11-09): the Combined reference production (planning/app/checks combined-e2e journey, report QA-combined-project-end-to-end-journey.md) is a gate for releases that ship Music Video as a flagship feature; record its result and the scorecard (planning/replan/SCORECARD.md when available) in the review/QA report.

Correction (owner revised direction 2026-11-09 22:57): private releases are NOT blocked by the Music Video reference-production gaps; record the 3462i result in the engineering-readiness scorecard. The gate applies to a future PUBLIC release only.

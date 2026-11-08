## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (QA-1.6.8b report)
Done: checkpoints 1-4
Next action: none; 3446d (clean baselines gate) is queued next
Failing: none (5 medium qa:ui Profile/Settings @100 visual rows, baseline drift, in 3446d)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: QA-1.6.8b
Release: 1.6.8
Lane: A
Size: large
Depends: QA-1.6.8-fixes
Owns: planning/reports, docs/FLAKY.md
Must-not-touch: stable data, watcher/release scripts

## Goal
Re-run the QA gate for 1.6.8 and complete the scope QA-1.6.8 left untested (see "Not done" in planning/reports/QA-1.6.8.md). Original acceptance text is in planning/CODEX-TASK.md history / QA-1.6.8; all of it applies.

## Checkpoints
1. Re-run typecheck, `npm test`, build, build:native, test:native, audit:release, bench:budgets, drill:restore, drill:crash, health:check. Done when all pass; log any fail-then-pass in docs/FLAKY.md (first `npm test` of QA-1.6.8 exited 1 with unseen summary).
2. `npm run qa:ui` run in the foreground in pieces (e.g. `-- --matrix=smoke`, then pr) so each finishes under the 600 s limit; copy planning/reports/qa-ui-1.6.8.md into the report. Done when no critical/high.
3. Harness/native evidence for: record/edit/play/render audio+MIDI, WAV/FLAC/MP3/stems, save/reopen with no video, tempo changes, lock/logout/quit recovery, plaintext disk scans, 1.6.6 migration + newer-version refusal, MX-1 meter, MX-3, MX-4, MU-3, MU-7, real-workload benchmark.
4. Quote section7 criteria verbatim from docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt with a verdict each.

## Manager decisions
- Missing hardware is labelled untested, not a blocker unless it hides critical/high.

## Manager note 10:17 PT
Run the pr matrix per CURRENT-RULES "qa:ui pr matrix is longer than the 10-minute Bash limit": start `npm run qa:ui` with run_in_background, then call `node planning/app/wait-qa-ui.mjs <ISO start>` in the foreground until "finished". The report file is named after package.json version (currently planning/reports/qa-ui-1.6.7.md until prep bumps it); copy that one. Documents studio is deferred to 1.6.12 (its SIGNOFF MISSING line satisfies any gate).

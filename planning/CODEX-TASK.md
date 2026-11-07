## STATE (updated 2026-11-07 by Claude)
Last commit: a3ae297 1.6.7 QA: QA-1.6.7k CP2 MIDI take lock/unlock recovery 15/15 + 10/10, report, STATE (Claude)
Done: CP1 (tempo-change MIDI unit tests), CP2 (claude-midi-record 15/15 + claude-midi-recovery 10/10), CP3 (crash diagnostics 7/7), CP4 (benchmark numbers from 610 s soak, 0 xruns), CP5 (test-native 48/48); reports/QA-1.6.7k.md
Next action: CP6 fix claude-midi-record-stall.mjs input-list race, rerun 3x, update docs/FLAKY.md; then CP7 header update of reports/QA-1.6.7.md.
Failing: none
Files in progress (uncommitted): pre-existing dirty files from entry (docs/help images, planning checks/reports, CODEX-LOG.md) not mine; not committed.

# Task

Status: ready
Model: sonnet
Id: QA-1.6.7b-continuation
Release: 1.6.7
Lane: A
Size: medium
Depends: QA-1.6.7
Owns: planning/reports/QA-1.6.7*.md, planning/app/checks (harness checks only), test/ (tests only), docs/FLAKY.md
Must-not-touch: product code except a fix for a confirmed critical/high defect (then add a FIX task note in the report)

## Goal
Finish 1.6.7 QA so the report can say `Result: done` (or list a real critical/high blocker). Continues reports/QA-1.6.7.md "NOT done / untested".

## Manager decisions (2026-11-07 01:12 PT, final; do not ask the owner)
- OUT OF SCOPE for 1.6.7 (mark "n/a, later release" in the report, not untested): FLAC/MP3/stems export (UI says later update), MX-1/MX-3/MX-4/MU-3/MU-7 in-app (1.6.8), PQ-3 pseudo-locale, PQ-5 CI platform builds, PQ-6, PQ-7 demo (1.6.9), Journeys that need 1.6.8+ features. Physical MIDI keyboard, real device unplug and 4K display: hardware not available unattended -> label "hardware unverified" (not a blocker, same as earlier releases).
- Already covered this session: privacy/decoy/Private window re-run (QA-1.6.7g), 1280x800 layout (QA-1.6.7h), real WASAPI soak 610 s 0 xruns (QA-1.6.7i), older/newer project open (QA-1.6.7j). A released-1.6.6 file: create one from the v3 fixture path used in claude-older-newer-project.mjs (it is the 1.6.6 format) - that satisfies criterion 7; note it.
- Native tests: run them with `powershell -File planning/hw.ps1 test-native` (npm run test:native); ctest "No tests were found" is not a failure. Do not run native exes directly.

## Checkpoints (each: run, record result in reports/QA-1.6.7k.md, commit)
1. Tempo-change MIDI record + play (harness or unit test at two tempos; take lands at correct sample/beat). Done when: passes.
2. Logout/lock recovery of a MIDI take (lock during record -> take interrupted, no plaintext, recovered after unlock). Done when: passes (reuse claude-midi-record*.mjs where possible).
3. PQ-1 crash diagnostics: per-process crash report written locally, redaction of paths/keys, zero network (existing tests or a harness check). Done when: passes.
4. Real-workload benchmark for 1.6.7: one music project with synth tracks, CPU/memory/xruns via hw.ps1 soak-rt or bench script; numbers in report (no budget fail = pass).
5. hw.ps1 test-native passes.
6. Fix the claude-midi-record-stall.mjs input-list race (wait for the list), rerun 3x green, update docs/FLAKY.md.
7. Update reports/QA-1.6.7.md header: `Result: done` if no critical/high defect is open and items 1-6 pass (list n/a and hardware-unverified items explicitly); otherwise `Result: blocked` with the defect and a FIX queue note in the report. Status: done.

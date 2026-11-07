Task: QA-1.6.7
Agent: Claude
Result: partial
Commits: none (docs/FLAKY.md row and this report only, committed with the report)

## Gate commands (all run on develop at db47e5f, real output)
- `npm run typecheck`: clean.
- `npm test`: tests 2425, pass 2424, fail 0, cancelled 0, skipped 1.
- `npm run build`: built (existing INEFFECTIVE_DYNAMIC_IMPORT warnings only).
- `npm run build:native`: all targets built (audio-service, dsp, midi, rec, rt, synth tests).
- `npm run test:native` (via hw.ps1): 48/48 pass, incl. MIDI input protocol7, MIDI output worker, protocol6 MIDI callback, instrument host (D8c cp4), offline instrument render (D8c cp6b), lock retention of native-only MIDI, renderer-busy service clock, device-lost, supervisor restart.
- `npm run test:rt` (via hw.ps1): ALL PASSED (routing, graph swap, queue stress, no allocation in render, offline == real-time).
- `npm run health:check`: OK, no new regression (7 cycles, 2 boundary violations, 59 high-complexity, duplication 0.33%, all equal to baseline).
- `npm run audit:release`: OK, 0 production advisories (npm audit --omit=dev all zero).
- `npm run bench:budgets`: 25 metrics, 5 unmeasured, 0 failing. Most metrics report "missing" (no 1.6.7 measurements). Not a regression, but real-workload CPU/memory/xrun benchmark for 1.6.7 was NOT produced here.
- `npm run drill:restore`: 2/2. `npm run drill:crash`: 175 cases, 168 crashes injected, 0 failures.
- `ctest` via hw.ps1: "No tests were found" (the native test exes are not registered with CTest); mm-midi-test/mm-synth-test/mm-rec-test/mm-dsp-test exes could not be run directly here (command refused in unattended mode). Their coverage is only what test:native exercises.

## In-app harness (isolated TEMP profiles, via hw.ps1 check)
- claude-midi-record.mjs 15/15 (record, one clip, one undo, lock ends take, journal encrypted).
- claude-midi-recovery.mjs 10/10 (unplaced take offered after restart, placed once, notice gone, journal kept).
- claude-midi-record-quit.mjs 9/9 (graceful quit, journal exists, no plaintext, no resume).
- claude-midi-record-stall.mjs: FIRST RUN 10/12 (FAIL "select test MIDI input", FAIL "take started"); rerun 12/12. Logged in docs/FLAKY.md; not quarantined. The failed run still passed all stall/no-hang/no-plaintext assertions.
- codex-instrument-play-export.mjs 11/11 (piano roll, play/stop without error, WAV render non-silent, 1152044 bytes).
- codex-instrument-protected-reopen.mjs 10/10 (sealed project, password, identical score after reopen, no plaintext note text in profile/scratch/TEMP).
Earlier-release evidence (QA-1.6.6b) for audio recording/lock/decoy/Private window is unchanged; not re-run here.

## Section 7 criteria
Applied criterion 7 of docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt, line 50 (verbatim): "Open an older Montage Maker file from an earlier version -> edit/export without data loss -> optionally opt into a combined project path via a safe migration. Windows/macOS/Linux results must be labeled tested vs unverified." Evidence: crash drill data-migration scenario (25 cases, 0 failures) and restore drill (plain and protected backups restore with identical hashes). In-app (QA-1.6.7j, claude-older-newer-project.mjs via hw.ps1, 6/6): an older-version (v3) file made by the harness opens with scene/media intact and editable; a version-99 file opens with the banner "Opened read-only: It was made by a newer version of Montage Maker...", a save attempt is refused and the file stays byte-identical. Not exercised: a project file actually written by a released 1.6.6 build (no such fixture; git tag listing was refused unattended), so the older file is a v3 rewrite of a current file. Tested platform: Windows 11 only; macOS/Linux unverified.

## NOT done / untested (so this is partial, not done)
No critical/high defect was found, but these acceptance items were not verified and no completion is claimed:
- Audio+MIDI export to FLAC, MP3, stems (only WAV verified); save/reopen into Music Studio with no video created and video-only audio-service lazy (unit-test level only).
- Tempo-change recording/play, disconnect/kill (kill covered by native supervisor test), logout recovery.
- Real-workload benchmark with CPU/memory/xruns for 1.6.7.
- MX-1 meter accuracy 0.1 dB and 1280x800/4K keyboard, MX-3 gain parity, MX-4 pan laws, MU-3 chords/scale, MU-7 tuner/count-in/routing, in-app.
- PQ-1 per-process crash/redaction/zero network, PQ-3 pseudo-locale, PQ-5 CI platform builds, PQ-6 optional screenshot/bundle zero upload, PQ-7 demo copy: not run in this session.
- Profile/decoy/Private/detached privacy re-run for 1.6.7 and layout screenshots.
- Journeys 0/D1/2/5/6/7 full pass.
Hardware untested: physical MIDI keyboard hardware, device unplug (simulated only), 4K display.

## Follow-ups
- Fix harness race in claude-midi-record-stall.mjs (wait for input list), see docs/FLAKY.md.
- Continuation QA-1.6.7b to run the unverified list above (needs a queue file; I did not create one, runner owns promotion).

## STATE (updated 2026-11-06 by Claude)
Last commit: (see git log) 1.6.7 MIDI: DAW-D3b cp1+cp3 project-change reset and epoch-before-first-packet test
Done: cp1 (MidiCaptureHost.resetForProjectChange wired in midiCaptureIpc projectChanged; test), cp3 (epoch change before first packet test)
Next action: cp2 wire scanUnplacedMidiJournals (src/main/midiTakePlacement.ts:64) to project open with a recovery prompt, then cp4 harness checks (sign-out, stalled native), help page, report.
Failing: none (midiCaptureHost 10/10, midiCaptureIpc pass, typecheck clean)
Files in progress (uncommitted): none

# Task

Status: ready
Id: DAW-D3b-midi-recording-qa-followups
Release: 1.6.7
Lane: A
Model: sonnet
Size: medium
Owns: src/main (midiCaptureHost, App project-change wiring), src/renderer (music recording recovery UI), test/, planning/app/checks, docs/help/music
Must-not-touch: release/runner scripts; the Option A lock contract (planning/roadmap/DECISION-2026-11-06-midi-lock-option-A.md) must not be weakened
Tests: npm run typecheck; focused tests (midiCaptureHost, midiCaptureIpc, midiLockAfterFlush, midiRecordingCapture); hw.ps1 harness checks; full npm test + build before last commit
Depends: DAW-D3-enable-midi-recording (done apart from these items)

Remainder of DAW-D3 from the qa-engineer review (see planning/reports/DAW-D3-enable-midi-recording.md and DEFERRED-FEATURES.md). Checkpoints, commit each:
1. Call midiHost.dispose() (or an equivalent fail-closed reset) on project change, with a test that a take in progress on a project switch is closed and the flusher unregistered.
2. Wire scanUnplacedMidiJournals to project open so finished-but-unplaced takes in userData/midi-takes (after crash/restart) get a recovery prompt; test plus one harness check.
3. Test: lock-epoch change between start() and the first packet fails closed.
4. Harness checks: Windows sign-out simulation and stalled native process (fail closed), with plaintext scans of TEMP/profile.
Then update the help page if recovery UI is user-visible (with a real shot), report, Status: done.

## STATE (updated 2026-11-10T02:15 by claude-opus)
Last commit: (this commit) checkpoints 2-3 real-device run, report, benchmark row, follow-ups
Done: 1, 2, 3
Next action: none (task done); next queued 3462ic1-FIX-music-video-device-disconnect-notice. Manager: move planning/QUIET to planning/_to_delete/.
Failing: harness --real-device=Focusrite step 10 "Music Video studio tells the person about the disconnect" (notice inCombined null) -> 3462ic1
Files in progress (uncommitted): planning/QUIET (untracked, needs manager move)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: QA-reference-production-real-device
Release: 1.6.9
Lane: A
Size: small
Depends: QA-reference-production-adverse-conditions (done; harness steps 8-11 exist), HW-scarlett-2i2-inventory (done)
Owns: planning/app/checks/combined-e2e-journey.mjs, planning/reports, docs/benchmarks/combined-reference-production.md
Must-not-touch: product code (test + report only; real failures become numbered follow-up files before 3496); Scarlett drivers, firmware and device settings; stable data
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/combinedJourney.test.ts; the harness run below in QUIET mode

# Goal
Steps 10 (device disconnect) and 11 (deadline misses) of the Music Video reference production ran on the paced NULL clock only (QA-reference-production-adverse-conditions): the null clock has no device, so `debugUnplug` did not exercise the disconnect path, and the deadline-miss counters (callbackOverruns / lateCommands / missingFrames from the transport play/stop replies) were measured without a real device. Repeat both on the owner's Focusrite Scarlett 2i2 (official QA device, CURRENT-RULES "REAL HARDWARE").

# Checkpoints
1. Opt-in device mode in the harness: env `MM_E2E_REAL_DEVICE=<output device id>` makes steps 10/11 open that device through the normal audio setup API instead of `debugNull(2, { realtime: true })`; without it the harness behaves exactly as now. Done when: harness without the env still passes 58/58.
2. Run in QUIET mode (create planning/QUIET, wait for LANE-B-IDLE, run via `planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs`, then move QUIET to planning/_to_delete/). Re-read the device generation + driver version first and record them. Done when: step 10 shows state `disconnected` during unplug with the standard "Disconnected: ..." status text and `open` after replug (or a FAIL with evidence), and step 11 reports the counter deltas over 10 s on the real device.
3. Report planning/reports/QA-reference-production-real-device.md + a results row in docs/benchmarks/combined-reference-production.md; commit.

# Manager decisions (already made by QA-reference-production-adverse-conditions, claude-opus)
- Deadline misses are read from the transport play/stop replies (`result.callbackOverruns`, `lateCommands`, `missingFrames`, `xruns`); the engineStats event is not forwarded to the renderer and no product change is needed to measure them.
- Recovery check for step 10 = device state back as before (or `open`, or the standard Disconnected notice) AND the transport still playing with its position moving on.
- Engine `tracks: 0` while playing from the Music Video studio (the song is not loaded into the engine there) is a finding for 1.6.12 Combined, like "song mixed into the video export"; not a fix task.
- If the Scarlett is not connected or the PC cannot be made quiet, write `Result: blocked` naming the reason; never measure on a busy PC (contaminated).

# Commit rule
One commit per completed checkpoint group, subject `1.6.9 QA-reference-production-real-device: ... (<agent>)`, STATE updated before each commit.

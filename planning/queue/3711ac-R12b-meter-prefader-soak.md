Status: queued
Model: sonnet
Agents: claude
Id: R12b-meter-prefader-soak
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-meter-prefader-signal
Owns: planning/reports/R12b-meter-prefader-soak.md, planning/QUIET (create + write FINISHED only)
Must-not-touch: stable checkout/data; runner/release scripts; other queue files; native/audio-service/src (measurement only; an engine fix is a separate task)
Patent: none known
Tests: npm run build:native (if the exe is stale); QUIET soak via planning/hw.ps1 soak-rt and `npm run soak:rt -- loudness`

# Goal
Close the one open item of R12b-meter-prefader-signal (report planning/reports/R12b-meter-prefader-signal.md, "Not done"): prove the pre-fader meter accumulator (403824caa: 4 multiply-adds + 2 compares per sample per track, 20-byte larger meter ring record) does not make the RT soak worse, with analysis on vs off, on a QUIET PC.

## Checkpoints
1. Quiet window. Create planning/QUIET, wait until planning/LANE-B-IDLE exists (lane B/C idle). Done when LANE-B-IDLE is seen; if it does not appear within the session, Result: waiting (do not run a contaminated soak).
2. Soak. Run analysis off (`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 soak-rt`) then analysis on (`npm run soak:rt -- loudness`), foreground with timeout. Record the SOAK / SOAKLOUD / SOAKRAM / SOAKSTALL lines for 128 frames (and the other sizes printed). Done when, at 128 frames, analysis on has 0 deadline misses and 0 callback overruns (or no more than analysis off), cpu peak not materially worse, tap drops 0, RAM flat.
3. Close. Write FINISHED into planning/QUIET (agents cannot delete it; the manager moves it). Report with verbatim lines, compare against the previous soak reports (planning/reports/R12b-monitoring-soak.md if present). If worse: Result: partial and queue a FIX task with the numbers; never change the engine in this task.

## Manager decisions (made by the R12b-meter-prefader-signal agent)
- The soak was not run in the parent: lane B was running (no LANE-B-IDLE) and creating QUIET would idle lanes B/C for an unbounded wait; a measurement taken while the other lane builds is invalid.
- Analysis-on run uses the existing `loudness` soak flag (master tap + analyser thread). First check (Grep MeterScope/publishMeter in rt_test.cpp soak()) that the soak tracks are metered; if not, note it in the report and queue a test-only follow-up instead of editing the engine.
- Pre-fader meters were never derived from post/gain (wrong with mute or -inf); this task only measures cost.

## Binding rules (every task)
- RT thread never waits on IPC/disk/locks/renderer. Contaminated runs are reported as contaminated, never as pass/fail.
- Commit rule: "1.6.12 mix: R12b-meter-prefader-soak ... (<Agent>)".

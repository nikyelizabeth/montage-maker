Status: queued
Model: sonnet
Agents: claude
Id: R12b-resampling-tap-soak
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-resampling-b (done: 45728fe65, 817c2029c); a QUIET window with LANE-B-IDLE (manager schedules)
Owns: planning/reports/R12b-resampling-tap-soak.md
Must-not-touch: stable checkout/data; runner/release scripts; other queue files; native/src and src/ (measurement only)
Patent: none known
Tests: npm run test:native; RT soak via planning/hw.ps1 soak-rt with record taps active

# Goal
Soak the R12b-resampling-b record tap on the RT thread in QUIET mode (deferred from the parent: no QUIET window).

## Checkpoints
1. Confirm planning/QUIET is active and LANE-B-IDLE exists; else stop with `Result: waiting` (no contaminated run).
   Done when both files are seen.
2. Run the RT soak (`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 soak-rt ...`) with one recorder
   track recording a track tap and one printing the master. Done when the soak reports no xruns/deadline misses beyond the
   existing baseline, no allocation on the RT thread, and the take lengths match the soak duration.
3. Report with verbatim soak output; write FINISHED into planning/QUIET (agents cannot remove it).

## Manager decisions (from parent)
- Master print silences the target track only; a bus the target already feeds is refused.
- No resampler on the RT thread; device-rate differences stay in the decoder.
- Placed in queue-hold (not queue) because, like the other soaks there, it needs a manager-scheduled QUIET window.

Status: done
## STATE (updated 2026-11-16 by claude-opus)
Last commit: R12b-surround-soak (soak PASS)
Done: cp1-cp4: QUIET reached (LANE-B/C-IDLE), 3 x 300 s device soak (stereo / 5.1+lanes / stereo) 0 xruns 0 overruns each, QUIET FINISHED, report planning/reports/R12b-surround-soak.md
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none
# Task
Overlap-ok: yes (inherits R12b-surround-lanes: 1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-surround-soak
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-surround-lanes
Owns: planning/QUIET (create; write FINISHED when done), planning/reports/R12b-surround-soak.md, planning/spikes/surround-soak/* (new soak fixture copies and logs only)
Must-not-touch: stable checkout/data; runner/release scripts; existing planning/queue* files; native/ and src/ (measure only; a finding becomes a follow-up task); hardware settings, drivers, Focusrite Control
Patent: none known
Tests: the RT soak only (QUIET mode, lanes B/C idle); no code changes, so no npm test

# Goal
The RT soak owed by R12b-surround-engine-ui and R12b-surround-lanes (both reports: "RT soak NOT run: needs QUIET"). Show that a surround master with surround automation lanes adds no xruns compared with the same project on a stereo master.

## Checkpoints
1. QUIET: create planning/QUIET, wait until lanes B and C are idle (no AGENT-LOCK-B / AGENT-LOCK-C), take the hardware lock through planning/hw.ps1. Done when the soak can start uncontaminated.
2. Fixture: a copy (in a temp folder) of a multi-track project (e.g. planning/spikes/tm/*.montage.json) with master format 5.1, every track with a surround panner and at least two tracks with azimuth lanes moving continuously; and the same project on a stereo master.
3. Soak: the same duration, device, buffer size and worker count for both runs (the existing soak tooling used for earlier RT soaks); record xruns / overruns, worst callback and CPU. Done when both runs are logged and compared in the report (no new xruns vs stereo = pass).
4. Write FINISHED into planning/QUIET, report `Result: done` (or a follow-up task naming the problem if the surround run shows new xruns).

## Manager decisions
- If QUIET cannot be reached within the session, report `Result: waiting` naming the busy lanes; do not run a contaminated soak.

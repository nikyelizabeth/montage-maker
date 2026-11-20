# HW-SCARLETT-2g A7 1 h soak (shared 441, Output R -> Input 2)
Agent: claude-opus
Result: done (PASS)

## Run
- Conditions: planning/QUIET created by this task; waited for LANE-B-IDLE (LANE-C-IDLE already present) before starting. Owner-attended (manager note 14:57 PT: Scarlett present, loopback Output R -> Input 2 plugged). No device, gain, INST, Focusrite Control or driver changes.
- Command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-scarlett-wasapi-sweep.mjs a7 3600 wasapi-shared 441` (HW-LOCK held by hw.ps1), exit code 0.
- Device: Focusrite Scarlett Solo 3rd gen; output "Speakers (Focusrite Usb Audio)", input "Analogue 1 + 2 (Focusrite Usb Audio)", wasapi-shared, 44100 Hz, 441 frames, MM_RT_INPUT=2 (default). Driver version not re-read in this run (inventory not run, to keep the soak uncontaminated).
- Result file: planning/hw-results/HW-SCARLETT-2-a7-wasapi-shared-1795043783867.json

## Results (verbatim from the result JSON)
| metric | value | criterion | verdict |
|---|---|---|---|
| seconds | 3600 | 3600 | ok |
| xruns | 0 | 0 | PASS |
| callbackOverruns | 0 | 0 | PASS |
| recDropped | 0 | 0 | PASS |
| recGaps | 0 | 0 | PASS |
| recFramesPulled / expected | 158765292 / 158760000 (+5292, 0.12 s start/stop slack) | - | ok |
| track lostFrames / sinkDroppedFrames | 0 / 0 | - | ok |
| cpuMax / cpuPeakMax | 0.0041 / 0.0217 | - | ok |
| clock | syncState locked, clockSource device, master audio | - | ok |
| Input 2 (loopback) | peak -18.4 dBFS, min window -18.5 dBFS, 0/715 silent windows | signal throughout | ok |
| Input 1 (unused) | -88.7 dBFS, 715/715 silent | silent | ok |

Timeline (5 s samples): xruns stayed 0 for the whole hour; input level 0.1191 -> 0.1196 (slow drift of +0.04 dB, no dropouts).

Verdict: PASS against recGaps 0, recDropped 0, callbackOverruns 0, xruns 0. Confirms the 2f shared-mode xrun filter (mmxrun::Filter) holds over 1 h with no false or real xruns.

## Tests
No code changed; no typecheck/test run needed (evidence-only task).

## Commits
See CODEX-LOG line (report + result JSON).

## Not done / follow-ups
- None for this task. QUIET contains FINISHED; manager moves it to planning/_to_delete/ (agents cannot remove it).
- Pre-existing dirty tracked paths in the worktree (shots, queue deletions, CODEX-TASK.md etc.) were not touched or committed.

Status: queued
Model: opus
Id: HW-SCARLETT-2g-a7-soak
Release: 1.6.11 (hardware evidence)
Lane: A
Size: small
Depends: HW-SCARLETT-2f-xrun-counter-input-picker-soak
Owns: planning/reports/HW-SCARLETT-2g*.md, planning/hw-results/**
Must-not-touch: drivers, Focusrite Control settings, RT callback path, ASIO, source files

# Goal
Checkpoint 3 left over from HW-SCARLETT-2f: the A7 1 h soak, shared 441, loopback Output R -> Input 2, with the new shared-mode dropout filter.

# Checkpoints
1. In QUIET + LANE-B-IDLE (QUIET marker exists; lanes B/C idle) run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 soak mode a7` (runner-owned background, 3600 s). Done when the result JSON in planning/hw-results shows xruns, callbackOverruns, recDropped, recGaps and CPU; the report states pass/fail against: recGaps 0, recDropped 0, callbackOverruns 0, xruns 0 (or each counted xrun matches a recorded gap).
2. Write FINISHED into planning/QUIET (agents cannot remove it) and write planning/reports/HW-SCARLETT-2g-a7-soak.md.

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs are invalid; never touch Focusrite Control or drivers. MM_RT_INPUT=2 is the script default.
- 2f cp1: shared-mode xruns are filtered (mmxrun::Filter): a flag counts only when the engine rendered >= 3 blocks fewer than wall time implies within 250 ms. A 60 s shared 441 run showed 0 xruns / 0 gaps after the change (739 before).

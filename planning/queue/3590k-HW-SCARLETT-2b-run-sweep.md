# Task
Status: queued
Model: opus
Id: HW-SCARLETT-2b-run-sweep
Release: 1.6.11 (hardware evidence)
Lane: A
Size: medium
Depends: none
Owns: planning/reports/HW-SCARLETT-2*.{md,json}, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs, planning/reports/HW-SCARLETT-TEST-PLAN.md (matrix cells only), docs/hardware/scarlett-solo-3rd-gen.md (results section only)
Must-not-touch: product code, drivers, Focusrite Control settings, firmware

# Goal
Continue HW-SCARLETT-2: run the already-written sweep (planning/app/checks/hw-scarlett-wasapi-sweep.mjs, untested draft) on the Scarlett Solo and fill the WASAPI matrix rows.

# Checkpoints
1. Smoke: with planning/QUIET created (and LANE-B-IDLE present), `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-scarlett-wasapi-sweep.mjs a2 10 wasapi-shared`. Done when a JSON with open=ok and non-empty samples is written; fix the script (field names of getEngineState/recPull/listDevices bufferSizes) until it is.
2. A2/A4: `... a2 60` for shared and exclusive (~20 min). Done when every cell has xruns/overruns/cpu/rec frames recorded.
3. A6: `... a6 600` (use 180 if the total exceeds 90 min; note it). Done when each buffer has a result row.
4. Fill WASAPI rows in HW-SCARLETT-TEST-PLAN.md section 5 and the report; end with FINISHED written into planning/QUIET.

# Manager decisions already made
- Only 44.1 kHz is openable (HW-SCARLETT-1); no rate switching, no ASIO, no loopback-dependent suites (A3/A5/A7/A8).
- Contaminated runs (lane B active, GPU >15 %) are reported INVALID, never as engine pass/fail.
- Commit metrics JSON only; no long audio.

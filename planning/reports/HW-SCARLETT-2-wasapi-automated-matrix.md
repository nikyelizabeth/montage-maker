# HW-SCARLETT-2-wasapi-automated-matrix
Agent: Claude
Result: partial

## Journey status
N/A (hardware evidence task; no creator journey change).

## What was done
- Added `planning/app/checks/hw-scarlett-wasapi-sweep.mjs`: standalone (plain `node`, so `hw.ps1 check` can run it) driver for mm-audio-service. Usage: `planning/hw.ps1 check planning/app/checks/hw-scarlett-wasapi-sweep.mjs <a2|a6> [secs] [backend] [buffers,comma]`. For each backend x buffer cell at 44.1 kHz (the only rate A1 found openable): openDevice (Focusrite out + in), testTone on, recConfigure/recTrack/recStart on both inputs (in-memory pull queue, nothing written to disk), 1 s polling of getEngineState (xruns, callbackOverruns, cpuLoad, cpuPeak) and recPull (frames, gaps, dropped), then getLatency, recStatus, close. Writes metrics JSON to `planning/hw-results/`.
- NOT executed: syntax check (`node --check`) was refused in this unattended session, and no run happened (see below). The script is untested; treat it as a draft until its first run.

## Why no measurements
- `planning/hw.ps1 devices` waited on the HW-LOCK held by lane B (`ux-properties-montage-selection.mjs`) for more than the session's patience; I stopped the waiting process (no background process left).
- A timed measurement while lane B runs harness checks would be contaminated (CURRENT-RULES: QUIET + LANE-B-IDLE required); I did not create QUIET because lane B was not idle.
- No matrix cell in HW-SCARLETT-TEST-PLAN.md section 5 was filled (nothing measured; nothing invented).

## Starting facts from HW-SCARLETT-1 (2026-11-10, unchanged)
Shared: 44.1 kHz float, one engine buffer (441). Exclusive: 44.1 kHz 16-bit only, engine buffers 132..2048 (no 64). Cells to run: shared 441; exclusive each listed buffer. A6 time budget: ~9 cells x 10 min = 90 min (use 3 min per buffer if over).

## Owner manual session checklist (plan 4.2, M1-M8) - ready when the owner has 20-30 min
M1 confirm Solo (PID 8211) is the QA unit; M2 connect loopback (Speakers L -> Line input, no clipping); M3 switch rate in Focusrite Control 44.1->48->96 stopped, then once running; M4 unplug USB mid-playback, wait 5 s, replug; M5 unplug mid-record, replug; M6 sleep/resume idle and during playback; M7 approve/reject A8 PnP disable/enable; M8 remove loopback, restore monitor path.

## Follow-ups
- `planning/queue/3590k-HW-SCARLETT-2b-run-sweep.md`: run the sweep in a QUIET window and fill the matrix.

## Deviations
- Task not completed: blocked on HW-LOCK/QUIET contention, not on a technical limit.

## Manager: delete
- none

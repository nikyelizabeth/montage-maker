# Task

Status: queued
Model: opus
Agents: claude-opus
Id: ST6c2b-timecode-drift-run
Release: 1.6.11
Lane: A
Size: small
Depends: ST6c2-mtc-leader-native-send-and-drift-run; owner says the Scarlett Solo 3rd gen is plugged in again (held since 2026-11-12 18:03); QUIET mode
Owns: planning/reports, docs/help/music/timecode-sync.md ("What was tested" table only), docs/spec/timecode-sync.md ("What was tested" table only), planning/app/checks (one new drift check script)
Must-not-touch: src/, native/ (no engine change for a measurement), driver/firmware/device settings, Ltc.h / LtcPort.h

# Goal
ST6c2 checkpoint 4, split out because the owner's Scarlett is unplugged and held (CURRENT-RULES 2026-11-12 18:03). One-hour drift measurement between two independently clocked devices: this PC's onboard output -> Scarlett Solo 3rd gen input.

## Checkpoints
1. Preconditions: owner confirmed the Scarlett is back; QUIET created by the manager (other lanes idle). Record Windows audio driver versions (onboard + Scarlett), sample rate, buffer. Done when: the versions are in the report. If not met: Result waiting, nothing measured.
2. Setup in the app with isolated data: Send LTC on the onboard output channel, Follow LTC on the Scarlett input channel, 25 fps, offset 01:00:00:00 (two devices: this needs the service's leader on one device and reader on another; if the service can only open one device at a time, use an external LTC source instead and write that down). Done when: status shows Locked.
3. Run 1 h; log `timecodeSync:status` driftPpm, state, errors, dropouts every 10 s to planning/reports/ST6c2b-drift-<date>.csv (new check script, `// check: oneoff` tag). Done when: >= 360 rows, no unlock longer than the freewheel.
4. Report: mean/min/max ppm, lock losses, decode errors; help + spec "What was tested" row moves from "Not tested" to tested with the measured number. Never fake or extrapolate a number; contaminated (non-QUIET) runs are invalid.

## Manager decisions (made by claude-opus in ST6c2)
- MTC send (cp1-cp3) is done and does not depend on this run.
- If the single-device limit makes onboard->Scarlett impossible inside one service, the safe option is an external LTC source (e.g. a second computer/phone app) into the Scarlett input; record it, do not change the engine for the measurement.
- Held in queue-hold (not queue/) because the owner holds every Scarlett run until they say the device is back; the manager moves it to queue/ then.

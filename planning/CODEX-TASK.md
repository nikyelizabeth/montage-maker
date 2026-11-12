# Task
Status: done
Model: opus
Id: HW-SCARLETT-2c-loopback-and-exclusive
Release: 1.6.11 (hardware evidence)
Lane: A
Size: medium
Depends: none
Owns: planning/reports/HW-SCARLETT-2c*.{md,json}, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs, planning/reports/HW-SCARLETT-TEST-PLAN.md (matrix cells only)
Must-not-touch: product code (findings go to a fix task), drivers, Focusrite Control settings, firmware

# Goal
Follow-up of HW-SCARLETT-2b (report planning/reports/HW-SCARLETT-2b-run-sweep.md): the loopback saw only -84 dBFS, and WASAPI exclusive delivers only ~65 callbacks/s below 2048 frames.

# Checkpoints
1. Loopback: with QUIET, run a short shared cell with testTone and print the peak per input channel; if still ~-84 dBFS, check in native source how testTone is routed (output channel start / which channels) and write the finding. Done when either a measurable level on Input 2 is recorded or the reason (routing vs cable) is documented. Never change hardware gain.
2. Exclusive pacing: read the WASAPI exclusive callback loop in native/audio-service (event wait / timer resolution) and write a diagnosis with evidence (timing JSON per cell); propose a fix task in the report (no product edits here). Done when the report names the cause or lists what was ruled out.
3. If checkpoint 1 succeeds: A4 channel map, A5 loopback latency/correlation per cell at 2048 exclusive and shared 441; fill the matrix. A7 1 h soak only at a buffer that runs real time.
4. Finish with FINISHED written into planning/QUIET.

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs are INVALID; metrics JSON only; Input 2 gain/INST are the owner's settings.

## Owner 2026-11-11 15:28 â€” run now
"Try the soak test again, it goes from right to channel 2." The cable is confirmed: Solo rear output RIGHT -> Input 2. In 2b the test tone never reached Input 2 (-84 dBFS) â€” most likely the tone was only on the LEFT channel (or channel 1) of the output.
1. First a 5 s probe: play the tone explicitly on output channel 2 (right), then on both channels, then on left only; record inputs 1 and 2 each time and report the levels. Expect a clear level on Input 2 for right/both. If Input 2 stays silent for all three, stop and report the exact levels and the output device/channel count used (do not touch Focusrite Control or gain).
2. With signal confirmed: A4 channel map, A5 loopback latency + correlation + level (no clipping; lower the test tone if peak > -1 dBFS), in WASAPI SHARED first (it keeps real time), then the 1 h A7 soak in SHARED mode at 441 with the loopback running (xruns, drift, dropouts, latency stability). Exclusive-mode pacing (finding 1) is a separate investigation â€” run exclusive only at 2048 for A5 for comparison.
Use QUIET + LANE-B-IDLE as before and write FINISHED into QUIET at the end.

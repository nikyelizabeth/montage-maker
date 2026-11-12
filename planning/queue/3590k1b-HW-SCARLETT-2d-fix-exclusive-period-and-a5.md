# Task
Status: queued
Model: opus
Id: HW-SCARLETT-2d-fix-exclusive-period-and-a5
Release: 1.6.11 (hardware evidence + engine fix)
Lane: A
Size: medium
Depends: HW-SCARLETT-2c-loopback-and-exclusive
Owns: native/audio-service/src/Main.cpp (device open / measureRoundTrip only), test/audio*.test.ts, planning/reports/HW-SCARLETT-2d*.md, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs
Must-not-touch: drivers, Focusrite Control settings, RT callback path, ASIO

# Goal
Follow-up of planning/reports/HW-SCARLETT-2c-loopback-and-exclusive.md. Real-device results decide the engine work (no synthetic-benchmark tuning).

# Checkpoints
1. Log callback timestamps in WASAPI exclusive (frames per callback, interval) at 132/512/2048 and read IAudioClient GetDevicePeriod / JUCE min buffer; done when the report states the device minimum period with evidence.
2. Clamp/offer exclusive buffers >= the device minimum (UI and listDevices); done when a test shows buffers below it are not offered and 2048 still runs real time on the Solo.
3. measureRoundTrip gets an input channel parameter (default 1) so A5 works with the Output R -> Input 2 cable; done when latency/correlation is measured at exclusive 2048 and shared 441.
4. A7 1 h soak shared 441 with loopback in a session that can wait (script mode `a7 3600`), QUIET + LANE-B-IDLE, FINISHED in QUIET.

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs invalid; gain/INST are the owner's settings; the shared-mode xrun counter meaning (~15/s healthy) is clarified in the same task.

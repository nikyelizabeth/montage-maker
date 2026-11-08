## STATE (updated 2026-11-07 by claude)
Last commit: see git log (AUDIO low-latency buffers)
Done: cp1, cp2, cp2b, cp2c, cp4, cp5; cp3 pure rules
Next action: none here; cp3 wiring is queue/3443a-AUDIO-recording-preset-wiring.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: AUDIO-low-latency-buffers-and-recording-preset
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: src/shared/audioDevices.ts, src/main/audioDevices.ts, audio settings UI (renderer), native/audio-service (only if needed for 16/32 frame support), test/, docs/help
Must-not-touch: native/third_party

## Goal
Owner request 2026-11-07 00:41 PT: add 16-, 32- and 4096-frame buffer sizes, and (00:47 PT) allow sizes beyond 4096 when the device supports them and a "Recording" low-latency preset.

## Checkpoints
1. BUFFER_SIZES gains 16, 32 and 4096 (now 16, 32, 64, 128, 256, 512, 1024, 2048, 4096). The settings list shows only sizes the open device reports in `bufferSizes` (native Main.cpp already reports them); if the device reports none, keep today's list. Done when: unit tests cover validation of 16/32/4096 and filtering by device-reported sizes.
2. Sizes 16 and 32 show a short note in the UI: very low latency, may cause dropouts on busy projects; plugins hosted out of process add one buffer (from the DAW-E1 design). Saved 16/32 choice falls back to the nearest supported size with a notice when a device does not support it. Done when: fallback test passes.
2c. Beyond 4096: also accept 8192 and 16384, and any other size the open device reports in `bufferSizes` within 16..16384 frames (validation accepts a reported size even if not in the fixed list; reject anything outside the range or not reported). These large sizes get the same high-latency note with the computed ms for the current sample rate. Done when: tests cover 8192/16384 accepted only when reported, out-of-range rejected, and offline render/export unaffected.
2b. 4096 shows a note: highest latency (about 85 ms at 48 kHz), for very heavy mixing or playback only, not for recording or live playing; the Recording preset never uses it (nor any size above 4096). Done when: UI note + preset exclusion test.
3. Recording preset: optional setting "Use low-latency buffer while recording" with a chosen size (default 128, any supported size incl. 16/32). Switches when recording/monitoring starts and back to the normal size when it stops, without losing the take; switching never happens mid-take. Done when: tests cover switch on arm/record, restore on stop, no switch mid-take, and xrun counter reset/reporting.
4. Null-device / native test: open at 16, 32 and 4096 frames (null device) and render blocks without errors; hw.ps1 test-native passes. Note real-device results in report if hardware allows.
5. Help page (audio settings) updated; report planning/reports/AUDIO-low-latency-buffers.md, Status: done.

## Tests
Focused tests for touched files, npm run typecheck, hw.ps1 test-native; full npm test once before the last commit.

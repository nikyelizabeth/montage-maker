## STATE (updated 2026-11-07 by claude)
Last commit: (cp1 commit below) 1.6.8 AUDIO: cp1 recording preset persistence + IPC
Done: cp1 (src/main/audioRecordingPreset.ts, audio:recPreset:get/set, preload recPresetGet/recPresetSet, 'audiorecpreset' app file; test/audioRecordingPreset.test.ts 3/3, windows 16/16, typecheck clean)
Next action: cp2 settings UI in AudioDeviceSetup.tsx (checkbox + size select via recordingPresetBuffers + bufferNote), then cp3 switching in audioRecording/audioIpc.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: AUDIO-recording-preset-wiring
Release: 1.6.8
Lane: A
Size: medium
Depends: AUDIO-low-latency-buffers-and-recording-preset
Owns: src/main/audioDevices.ts, src/main/audioRecording.ts (call site only), src/preload (audio.devices IPC), src/renderer/src/components/music/AudioDeviceSetup.tsx, test/, docs/help/music/devices.md
Must-not-touch: native/third_party
Agent: claude
Output:

## Goal
Wire the already-tested pure rules `planRecordingBuffer`, `normalizeRecordingPreset`, `recordingPresetBuffers`, `xrunsSince` (src/shared/audioDevices.ts) into the app: the "Use low-latency buffer while recording" setting.

## Checkpoints
1. Persist the preset (`RecordingPreset`: enabled, frames) next to the saved device choice in main (`DeviceController`), validated with `normalizeRecordingPreset`; IPC get/set; protected profiles keep it in encrypted prefs like the device choice. Done when: a main test shows save/load round trip and junk becomes the default (off, 128).
2. Settings UI in AudioDeviceSetup: checkbox plus a size select listing `recordingPresetBuffers(device bufferSizes)` (never above 2048), default 128, with the 16/32 note from `bufferNote`. Done when: harness check (1 screenshot) shows it; screenshot copied to docs/help/music/images via `npm run help:shot`.
3. Switching: when a track is armed or input monitoring starts (and no take is running), call `planRecordingBuffer` and reopen the device at the returned size; after the take stops and nothing is armed, restore the normal size. Never reopen while `takeActive`. Show `notice` when a fallback size is used. Done when: tests (fake device controller) cover switch on arm, restore on stop, no switch mid-take, notice on unsupported size; typecheck clean.
4. Xruns: record the device xrun count at take start and report `xrunsSince` in the take summary/status; reset when the device is reopened. Done when: test for the reopen case.
5. Help page devices.md updated (remove the "not yet wired" sentence); report planning/reports/AUDIO-recording-preset-wiring.md.

## Manager decisions (already made)
- Preset never uses sizes above 2048; default 128; off by default.
- Switching is a device reopen done only while no take is active; the take itself is never interrupted.
- A saved preset size the device lacks falls back to the nearest supported size with a notice.
- Review: qa-engineer (sonnet) once at the end because it touches recording safety.

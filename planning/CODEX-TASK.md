## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 AUDIO cp1-3)
Done: cp1 (one SAMPLE_RATES in music/timebase.ts incl. 176400/192000, audioDevices/audioProtocol/midiClock import it), cp2 TS side (device filter by out.sampleRates unchanged), cp3 timebase/midi clock tests at 192k (test/highSampleRates.test.ts 3/3); native Main.cpp kSampleRates + cutoff clamp and PolySynth rate list extended (NOT yet built/tested)
Next action: build native and run `planning/hw.ps1 test-native`, add null-device 176400/192000 render/record test (cp4), then cp4b SRC quality, cp5 UI hint + bench, cp6 help page + report
Failing: none known (native not yet rebuilt)
Files in progress (uncommitted): none after this commit

# Task

Status: ready
Model: sonnet
Id: AUDIO-high-sample-rates-176k-192k
Release: 1.6.8
Lane: A
Size: medium
Depends: AUDIO-low-latency-buffers-and-recording-preset
Owns: src/shared/audioDevices.ts, src/shared/audioProtocol.ts, src/shared/music/timebase.ts, src/main (audio/music), src/renderer (AudioDeviceSetup, NewMusicDialog), native/audio-service (only if needed), test/, docs/help
Must-not-touch: native/third_party

## Goal
Owner request 2026-11-07 00:49 PT: support sample rates up to 192 kHz (add 176.4 kHz and 192 kHz) for audio devices and music projects, where the hardware supports them.

## Checkpoints
1. One source of truth: today there are three SAMPLE_RATES lists (src/shared/audioDevices.ts, src/shared/audioProtocol.ts, src/shared/music/timebase.ts). Make one shared constant [44100, 48000, 88200, 96000, 176400, 192000] and import it everywhere (keep lint:boundaries clean). Done when: grep finds one definition; existing tests pass.
2. Device setup: 176.4/192 kHz appear only when the device reports them (AudioDeviceSetup already filters by out.sampleRates); saved high rate falls back to the nearest supported rate with a notice on a device without it. Buffer-size latency notes compute ms from the actual rate. Done when: tests cover filtering, fallback, ms text at 192 kHz.
3. Projects: New Music dialog offers 176.4/192 kHz; project save/load, MIDI journal (midiRecordingStore), tempo map/timebase sample math, take placement and recovery are correct at 176.4/192 kHz (no overflow, sample-accurate). Done when: unit tests at 192000 for timebase conversions, MIDI journal validation and placement.
4. Engine and DSP: built-in synth/sampler parameter clamps derived from the actual Nyquist (audioProtocol cutoff clamp currently uses 96000), resampling of imported/recorded audio when project rate differs from file or device rate, offline render and export at 176.4/192 kHz (WAV), recording at 192 kHz. Done when: null-device native test renders/records at 176400 and 192000 without errors and with sample-accurate length; render-parity test vs 48 kHz within tolerance.
4b. Sample-rate conversion quality (owner 01:46 PT, ADDENDUM-MIX-ENGINE ME-6): fast mode for real-time playback, highest-quality mode for export/bounce/freeze, user setting; tests measure passband ripple and aliasing against a reference.
5. Budgets: note CPU/memory cost (192 kHz ~= 4x 48 kHz); UI hint on high rates ("higher CPU and disk use"). Measure one bench at 192 kHz and add to report.
6. Help page updated; report planning/reports/AUDIO-high-sample-rates.md, Status: done.

## Tests
Focused tests for touched files, npm run typecheck, npm run lint:boundaries, hw.ps1 test-native; full npm test once before the last commit.

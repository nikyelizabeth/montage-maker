## STATE (updated 2026-11-07 by claude)
Last commit: 14d2162b 1.6.8 AUDIO: per-rate synth cutoff clamp (0.45 x rate) for offline renders (CP2 native commit follows)
Done: CP4 engine part (src/shared/srcQuality.ts, decodeArgs/DecodeOptions.quality, PumpOptions.srcQuality default 'highest' = unchanged behaviour; srcQuality 2/2 measured: highest ripple <0.0001 dB at 18k, fast -0.68 dB at 18k; alias 30k->18k -102.6 dB highest vs -98.8 fast; audioProtected/audioPump green; commit follows). CP4 REMAINING: user-facing setting (settings store + UI select, fast for live preview / highest for export-bounce-freeze, wired to AudioPump srcQuality) -- do with CP5. CP3 (midiRecording 13/13 + midiRecordingStore 12/12 incl. new 192k/176.4k tests, typecheck clean; commit follows); CP1 (4a2649be); CP2 TS part (14d2162b); CP2 native part (test/native/audioHighRateNative.test.ts: exact-length WAV render at 176.4/192k, header rate, 440 Hz tone parity vs 48k, RT capture = offline hash, recording exact frames + bit-exact; test:native 56/56, typecheck clean)
Update 2026-11-07: CP4 user setting DONE (audio:srcQuality:get/set IPC, 'audiosrcquality' app file, getLiveSrcQuality feeds ClipPump, Select in AudioDeviceSetup) and CP5 UI hint DONE (176.4/192 kHz note). typecheck clean; audioPump+srcQuality 16/16.
Next action: CP5 remainder: one 192 kHz bench (~4x 48 kHz cost) for the report; then CP6 (help page, report planning/reports/AUDIO-high-sample-rates.md, full npm test + build).
Failing: none
Files in progress (uncommitted): none of mine (planning/CODEX-LOG.md, CODEX-TASK.md, queue deletions, Testing/ were dirty on entry)

# Task

Status: ready
Model: sonnet
Id: AUDIO-high-sample-rates-rest
Release: 1.6.8
Lane: A
Size: medium
Depends: AUDIO-high-sample-rates-176k-192k
Owns: src/shared, src/main (audio/music), src/renderer (AudioDeviceSetup, NewMusicDialog), native/audio-service (only if needed), test/, docs/help
Must-not-touch: native/third_party

## Goal
Finish the 176.4/192 kHz task. Done already (commits 3191ade4, f9cce520): one SAMPLE_RATES list in src/shared/music/timebase.ts (audioDevices, audioProtocol, midiClock import it); cutoff clamp from 192 kHz; native Main.cpp/PolySynth.h accept 176400/192000 (rebuilt); tests highSampleRates 3/3 and native null-device open+advance at both rates.

## Checkpoints
1. Device fallback: saved high rate on a device without it falls back to the nearest supported rate with a notice; ms text at 192 kHz. Done when: audioDevices test covers filtering, fallback and ms at 192000.
2. Per-rate Nyquist for synth/sampler clamps (cutoff <= 0.45*rate in the TS validator, not only the global max); native null-device render and record at 176400/192000 with exact length; WAV export at 192 kHz; render parity vs 48 kHz within tolerance. Done when: native test asserts frame counts.
3. MIDI journal (midiRecordingStore) validation and take placement tests at 192000.
4. ME-6 sample-rate conversion quality: fast (real-time) vs highest (export/bounce/freeze) user setting; tests measure passband ripple and aliasing against a reference.
5. UI hint on high rates ("higher CPU and disk use"); one bench at 192 kHz (~4x 48 kHz cost) in the report.
6. Help page, planning/reports/AUDIO-high-sample-rates.md, full npm test + build before the last commit.

## Manager decisions
- Single list lives in timebase.ts (no imports), re-exported by audioDevices.
- Native rate list extended directly; no new architecture.

# AUDIO-high-sample-rates-rest (1.6.8)
Agent: claude

## What / why
Finished 176.4 / 192 kHz support inside the existing architecture (no new process or format).

## Checkpoints and commits
1. Device fallback + ms text at 192 kHz: 4a2649be (audioDevices 14/14).
2. Per-rate synth cutoff clamp 0.45 x rate: 14d2162b (highSampleRates 4/4); native exact-length render, header rate, tone parity, RT = offline hash, exact recording: 9d3ca8be (test:native 56/56 at that time).
3. MIDI journal and take placement at 176.4/192 kHz: 78b3accd (midiRecording + midiRecordingStore 25/25).
4. ME-6 resampler quality: engine 62a55713 (srcQuality 2/2: highest ripple < 0.0001 dB at 18 kHz, fast -0.68 dB; alias 30k->18k -102.6 dB highest vs -98.8 dB fast). User setting 559357db: `audio:srcQuality:get/set`, app file `audiosrcquality`, `getLiveSrcQuality` feeds the live ClipPump; Select in Audio Device Setup. Default Highest = unchanged behaviour; export/bounce/freeze never use the setting.
5. UI hint at >= 176400 Hz (559357db). Bench (test/native/audioHighRateNative.test.ts): 4 s offline render best-of-2, 48 kHz 658 ms vs 192 kHz 2519 ms, ratio 3.83 (about 4x as expected).
6. Help: docs/help/music/devices.md section "High sample rates and conversion quality".

## Tests (real output)
- typecheck clean after 559357db.
- audioPump + srcQuality: 16/16 pass.
- audioHighRateNative: 3/3 pass (incl. bench). test:native: 54/54 pass (script does not list the high-rate file; run directly).
- Full `npm test`: tests 2805, pass 2804, fail 0, skipped 1.
- `npm run build`: succeeded (electron-vite, main/preload/renderer built).

## Deviations
- No harness screenshot taken for the new Select and hint (UI-only, shared Select component); help page has no image for them. Follow-up if the owner wants one.

Result: done

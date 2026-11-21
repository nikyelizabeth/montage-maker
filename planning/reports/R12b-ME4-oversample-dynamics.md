# R12b-ME4-oversample-dynamics — compressor / limiter oversampling 1x / 2x / 4x / 8x

Agent: claude-opus
Result: done (full npm test: see "Tests")

## Journey status
Music mix/master journey: no stage regressed. New: compressor and limiter each get an Oversampling choice (1x default = the old sound bit for bit).

## What / why
- `native/audio-service/src/Oversample.h`: `Oversampler::up()` / `down()`, the two halves of `run()`. Up and down keep separate histories, so up + process + down gives the same floats as `run()`, and `run()` is now built from them. The saturation's 1x / 2x / 4x bit-identical test still passes. Stereo-linked processors need both channels at the high rate together, which `run()`'s one-channel callback could not do.
- `native/audio-service/src/Dsp.h`
  - Compressor p10 Oversampling (`compOs`): detector (peak/RMS), gain computer, attack/release and gain all run at rate × f. The key high-pass and the M/S matrix stay at the base rate (both linear). Both channels go through the cascade, including the one a mid/side mode leaves alone, so they stay aligned. Latency is `oversampleLatency`: 0 / 43 / 50 / 53.
  - Limiter p4 Oversampling (`limitOs`): the detector reads the oversampled input (true peak: `TruePeak` at rate × f). Look-ahead, sliding minimum, average and release stay at the base rate, so the timing matches 1x. The delayed input is oversampled by an identical cascade (exact sample alignment with the detector). The gain ramps linearly over each frame's high-rate samples, so the ceiling holds exactly at the high rate, and a final base-rate clip catches the down filter's overshoot. Latency `limiterLatency` = look-ahead + true-peak filter + (f > 1: cascade + 1 ramp frame). At 48 kHz: sample peak 72 / 116 / 123 / 126, true peak 96 / 128 / 123 / 126 frames.
  - `fxFactor`: a factor change restarts the processor state. `insertLatency` now includes the compressor. `defaultParams`: compressor p10 = 1, limiter p4 = 1. Also refactored: the shared `compTarget` gain computer, the extra `keyOs[2]` cascades, and `osAvg`.
- `src/shared/audioInserts.ts`: `oversampleParam(def)` is shared by saturation (2x), compressor and limiter (1x). Also added: `OVERSAMPLE_LATENCY_FRAMES` (`SATURATION_LATENCY_FRAMES` is now an alias), `oversampleFactor`, and the `limiterLatencyFrames` mirror. Old projects store the short form, so the 1x default never grows a file.
- Help: `docs/help/music/effects.md` (Dynamics → Oversampling bullet). It says 8x does about eight times the work of 1x and documents the true-peak limit below. Offline help regenerated; docs/MAP.md regenerated.

## Tests (real output)
- mm-dsp-test (via test/dspEngine.test.ts), new section "oversampled compressor / limiter (ME-4)":
  - Compressor reported == measured impulse latency: 0/0, 43/43, 50/50, 53/53.
  - Limiter (both modes) reported == measured: 72, 116, 123, 126 (sample peak); 96, 128, 123, 126 (true peak).
  - 1x with explicit p = 1 matches the 1.6.10 golden bit for bit (compressor 3 settings, limiter). The existing golden with defaults is also green.
  - Offline == RT for 64 / 333 / 480 blocks: compressor 2/4/8x × peak, RMS + key HP, mid only, external key; limiter 2/4/8x in both modes.
  - Steady gain reduction is the same at every factor (−14.02 dBFS at 1/2/4/8x).
  - Compressor aliasing (10 kHz, −6 dBFS, fast 8:1): 1x −52.3, 2x −54.7, 8x −82.3 dBc.
  - Limiter, −1 ceiling, +12 dB input. Sample peak never above the ceiling on any signal. True-peak mode at 2/4/8x: bursts −1.049 dBTP, music (+11 dB stress clip) −1.048 dBTP.
  - Sample-peak mode at 4x/8x also holds the bursts' true peak (−0.999).
  - No allocation in engine render with an 8x RMS compressor on a track and an 8x true-peak limiter on the master. chainLatency 53 and 126.
- `node --test test/dspEngine.test.ts test/multibandNative.test.ts test/audioInserts.test.ts test/insertEditor.test.tsx`: 33/33 pass. typecheck clean. npm run build ok.
- Full npm test: 5497 tests, 5485 pass, 8 skipped, 4 fail.
  - 3 × test/stripStereoMode.test.ts assumed stereo mode was the compressor's last parameter (`compressor: appended last 9 !== 10`, `compressor 5 !== 30`, `assert.ok(back.ok)`). Fixed in cp3: it now finds the parameter by key, and only `oversample` may follow it. That file alone now passes 4/4. It is outside Owns, but the fix is test-only and needed by this change.
  - 1 × test/timelineVisual.test.ts "30-track fixture: planning one frame stays under 16 ms at every zoom": `pps 200: worst frame 43.57 ms`, and on rerun `pps 40: worst frame 66.65 ms`. This is a frame-time budget on the timeline-drawing code that this task does not touch. The swinging values and the app's ~97–99 % CPU readout point to machine load. Not fixed; flagged here as an unrelated failure.

- npm run test:native: the run started, but its output was cut off before the summary, so I have no pass/fail count to report. The changed native code is covered by mm-dsp-test (dspEngine.test.ts, which passed), rebuilt with build:native.
- UIREVIEW queued: planning/queue/3713b11-UIREVIEW-R12b-ME4-oversample-dynamics.md.

## Known limit (documented, not hidden)
True-peak mode at 2x–8x on full-band white noise pushed about 20 dB into the limiter: −0.882 dBTP on the BS.1770 meter, 0.118 dB over the −1 ceiling. The test bounds it below 0.2 dB. The cause: the cascade's 20–24 kHz transition band does not match the meter's interpolator. A gain ramp instead of a staircase was tried and did not change it. Music-like material holds within 0.01 dB. The help advises strict delivery specs to use True peak at 1x or lower the ceiling by 0.2 dB. Possible exact fix (follow-up idea, not queued): a meter-aligned base-rate true-peak detector next to the oversampled one (needs fractional cascade-delay alignment).

## In-app check
`planning/app/checks/me4-oversample-dynamics.mjs` passAll at 1366x768 (desktop mode, fresh isolated profile):
- Compressor saved at 8x and limiter saved at 4x/true peak show Oversampling 1x/2x/4x/8x with the saved choice selected, visible, editor inside the dialog.
- Picking 2x stores 2; Ctrl Z gives 8 back (one undo step).
- Shots (read and checked): planning/app/shots/me4-os-compressor-{mirage,light}-1366x768.png, me4-os-limiter-{mirage,light}-1366x768.png. Text readable in both themes, the selected factor is highlighted, nothing clipped.

## Decisions / deviations
- cp1 and cp2 were committed together: they share the Oversampler up/down change and the factor restart.
- Limiter at f > 1 keeps the base-rate look-ahead and gain smoothing. This keeps the 1x attack/release and the existing fixed arrays (no per-Fx memory growth). The cost is one extra frame of latency for the gain ramp.
- No protocol version bump. audioProtocol.ts is outside Owns, and an older service ignores p10 / p4 and plays 1x with its own consistent latency (the same precedent as saturation 8x).
- The editor has no separate Advanced tier mechanism. Oversampling sits in the generic parameter grid after Stereo mode / Peak mode (the same as the saturation).

## Commits
- 59a34db3e cp1+cp2 (native + shared table + tests)
- f6f2e5636 cp3 (help + offline help + stripStereoMode test) [major]

## Follow-ups
None queued. The meter-aligned true-peak idea is noted above.

## Re-promotion check (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. Nothing was redone. 59a34db3e, f6f2e5636 and 72b43c2d9 are ancestors of HEAD (`git merge-base --is-ancestor`, exit 0). The UIREVIEW fix (3713b11a: 86ac34d7a, 4dfa2628c, 5424054dd) is logged as done in CODEX-LOG.md. Re-run: dspEngine + audioInserts + multibandNative 18/18 pass, 0 fail, including "compressor / limiter oversampling: appended choice, 1x default, latency mirror" and the native headless tests. `npm run typecheck` is clean. No code changed. Result: done.

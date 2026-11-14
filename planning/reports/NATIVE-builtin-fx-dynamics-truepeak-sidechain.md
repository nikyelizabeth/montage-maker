# NATIVE-builtin-fx-dynamics-truepeak-sidechain (3589d), 1.6.11

Agent: claude-opus
Result: done

## Journey status
No journey changes. Existing compressor, gate and limiter inserts sound exactly as in 1.6.10, checked bit for bit against a verbatim copy of the 1.6.10 code. The new settings play and export through every path (graph chains, live `setInsert`, offline render). They are **not yet offered in the insert strip**:
- The generic strip shows only the 1.6.10 sliders.
- The 6 new presets stay out of its menu.

The dynamics editor (3589i) exposes them, with its help page.

## What and why
All parameters below are appended to the end of each type's list, as G4 note (c) requires. Every default reproduces the 1.6.10 sound.

**Compressor** (p6 to p8):
- Key source: 0 self, 1 external.
- Key high-pass: below 20 Hz = off, 20 to 500 Hz. 24 dB/oct Butterworth, applied to the detector only.
- Detector: 0 peak, 1 RMS (10 ms mean square).

**Gate** (p6 to p9):
- Key source and key high-pass, as on the compressor.
- Look-ahead: one of 0, 0.5, 1, 2, 5 or 10 ms. The audio is delayed while the detector reads the undelayed signal. The delay is reported as latency.
- Hysteresis: 0 to 12 dB. The default of 2 dB is the old hard-coded value.

**Limiter** (p3):
- Mode: 0 sample peak, 1 true peak. In true-peak mode the ceiling is in dBTP.
- The detector is our BS.1770 `mmloud::TruePeak`, the same one the loudness meter uses (4x oversampled, 2x at 96 kHz).
- The look-ahead grows by the filter's 24-frame delay: 72 + 24 = 96 frames at 48 kHz.
- Each frame's gain also covers the interval before it.
- The target sits 0.05 dB below the ceiling to absorb gain movement across the interpolation filter.

**Key input (DSP side)**:
- `Fx::process(..., keyL, keyR)`, and `Chain::process(L, R, n, rate, const KeyIn* keys)` with one `KeyIn` per position.
- External selected with no key connected means the processor keys from its own input.
- Routing between tracks remains DAW-GAP-SC1/SC2. `KeyIn` is documented as already delay-compensated, a requirement for SC2.

**Latency**:
- One formula, `latencyFor(type, p, rate)`. The audio thread and every PDC sum use it: `insertLatency`, `specLatency`, `builtinLatency`, `masterLatency`, `chainLatency`.
- `setInsert` now re-plans PDC when only a parameter changes the latency, not just when the type changes. This was a review blocker.
- On the audio thread, a changed latency, or a change of detector input (key source, key connected or not), restarts that processor clean.
- New `kMaxLat = 1024` frames for the gate ring and the chain's dry-path delay. At 192 kHz, 10 ms of look-ahead is clamped to 1024 frames, and the reported latency uses the same clamp.

**Gain reduction**: the compressor, gate and limiter all publish `grDb`, which already existed. New fixtures check the values.

**RT safety**:
- `TruePeak::prepare` is now allocation-free. Its coefficients moved from `std::vector` to a fixed `std::array`, with identical numbers, and `mm_loudness_test` passes.
- The limiter rebuilds the filter on the audio thread only when the oversampling factor changes, i.e. on a rate change.
- No locks, no I/O, and no allocation: the render allocation fixture shows 0.

**Storage (TS)**:
- A stored params array may be shorter than the table. A 1.6.10 file's 6 compressor values are valid, and the missing values mean their defaults. The engine already fills them the same way.
- `canonicalParams` drops trailing appended values that equal their defaults, and `newInsert`, `changeInsert` and `applyPreset` store that form. Opening, editing old parameters and re-saving therefore never grows a file, so 1.6.10 can still read it.
- Only a non-default new setting writes more values. That case triggers the existing backup-before-first-grown-save.
- New exports: `fullParams`, `minInsertParams`, `canonicalParams`, `stripParams`, `presetInMenu`, `GATE_LOOKAHEAD_MS`.

**Presets** (preset file version 2, canonical form):
- Vocal leveler
- Drum bus glue
- Bass even
- Noise gate (drums)
- Master limiter -1 dBTP
- Streaming limiter -1 dBTP

They are in `assets/music/presets/inserts`, the bank index (30 inserts) and `FACTORY_PRESETS`.

**Licence**: row added to docs/THIRD-PARTY-AUDIO.md. Own code; textbook dynamics and BS.1770 annex 2.

## Codex decisions (safest option, recorded)
- **No music format version bump.** G4 (c) and (f) suggested one for appended params. Instead, short arrays mean defaults, and the canonical form means the new values are written only when used. A bump would have made 1.6.10 show every project's whole music section as read-only. Now a 1.6.10 build is affected only when a file actually uses a new setting, which is G4 (f)'s stated harm limit.
- **Not exposed in the strip.** Sliders cannot hit choice steps (key source, detector, mode, look-ahead). Hiding them is safer than offering broken controls. 3589i builds the editor.
- **Gate look-ahead is a set of choices, not continuous.** Each value is a latency that re-plans PDC, so continuous dragging would re-plan constantly.
- **Not automatable:** look-ahead, limiter mode, key source and detector, since they change latency or reset state. Live and export would diverge under automation (review note). **Automatable:** key high-pass and hysteresis.
- **No protocol bump.** The new values fit in 16 params. An older service would just ignore them and play the 1.6.10 sound. The service ships with the app, so this matters only for mismatched dev builds.
- **No `[major]` tag**: the feature is not user-visible until 3589i.

## Deviations from Owns (minimal, required)
- `native/audio-service/src/RtEngine.h`:
  - The PDC sums use `insertLatency` / `latencyFor(type, p, rate)`.
  - `setInsert` re-plans on a latency change. This was senior-engineer blocker 1.
- `src/renderer/src/components/music/InsertStrip.tsx`:
  - Slider values come from `fullParams`. The short arrays would otherwise read `undefined`.
  - Slider list is `stripParams`, and the preset menu is `presetInMenu`.
  - No editor work.
- `test/native/audioRenderNative.test.ts`: new 3589d parity test, which is in `test/`.
- `assets/music/presets/bank-index.json`: the 6 new files.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/audioInserts.test.ts test/audioInsertsCompat.test.ts test/presetsLoad.test.ts test/builtinFxWiring.test.ts`: tests 32, pass 32, fail 0. Includes the new test "dynamics (3589d): appended params, short 1.6.10 arrays mean defaults, canonical storage". `chains-1.6.10.json` still loads and saves byte-identical.
- `test/dspEngine.test.ts` (mm-dsp-test): pass, ALL PASSED. The first run had 2 fixture failures: the gate release in the fixture was too long to be closed at the measuring frame. I changed the fixture's release to 5 ms; the code was unchanged.
  - **Golden (cp1a):** the compressor (4 settings × self/external-no-key), gate (3 × 2) and limiter (3 settings × 44.1/48/96 kHz) are memcmp-identical to the verbatim 1.6.10 reference. The pinned old-chain hash `daa8d99c964ce2c3` is unchanged.
  - **cp1b:** external key impulse at frame 2000. Output is untouched before it and ducks on exactly that frame, stereo linked. The gate is opened by an external key burst on its first frame.
  - **cp1c:** a 40 Hz key at -6 dBFS gives GR -13.33 dB without the key high-pass and 0.0000 dB with it at 100 Hz.
  - **cp2:** without look-ahead the transient's first frame is clipped by the closed gate. With 2 ms (96 frames) it passes at > 0.95. The output is exactly the input delayed by the reported latency. A chain at 50 % dry/wet stays aligned.
  - **Hysteresis:** with 2 dB the gate stays open 1 dB under the threshold; with 0 dB it closes.
  - **Clamps:** 10 ms is 441/480/960 frames at 44.1/48/96 kHz, and 1024 at 192 kHz.
  - **Engine:** `chainLatency` goes 0 → 96 frames on a look-ahead-only `setInsert`, and `pdcReplanCount` ≥ 1.
  - **cp3:** the full-scale fs/4 signal at 45° (+3 dBTP), with hard on/off bursts, polarity flips and loud noise, gives output true peaks of **-1.035 / -1.045 / -1.048 dBTP** at 44.1 / 48 / 96 kHz (ceiling -1). These are measured by our BS.1770 meter, the same `TruePeak` class that `mm_loudness_test` exercises.
  - Sample-peak mode lets more than -0.5 dBTP through on the same signal.
  - Below the ceiling, true-peak mode is untouched apart from the 96-frame delay.
  - Output is identical for 64- and 4096-frame blocks.
  - **cp4 (GR):** compressor peak and RMS at 4:1, 6 dB over: -4.5 dB ±0.2. Gate closed: -30 dB (its range). Limiter: -6.0 dB; true peak: -6.05 dB.
  - Render with key high-pass, RMS, gate look-ahead and a true-peak master limiter allocates nothing.
- **Service parity (cp5):** `node --import ./test/ts-hooks.mjs --test --test-name-pattern=3589 test/native/audioRenderNative.test.ts`: tests 3, pass 3. The new 3589d test covers:
  - getPdc: total 96 (gate look-ahead), master 96 (true-peak limiter).
  - The real-time capture after the output latency has the same float hash as the offline render.
  - A live `setInsert` that changes only the look-ahead re-plans PDC to 240 frames and reaches the next export, with the same bits as a graph that carries the new value.
- `test/loudnessEngine.test.ts` + `test/rtEngine.test.ts`: tests 2, pass 2. The real-time core passed in 26.6 s.
- `npm run build:native`: ok (two builds).
- `npm run test:native`: tests 115, pass 113, fail 0, skipped 2.
- Full `npm test`: tests 4481, pass 4478, fail 0, skipped 3.
- `npm run build`: ok.
- `npm run docs:map` then `docs:map:check`: "docs/MAP.md is current."

## CPU (cp5), one stereo instance, % of one core
Measured on this PC, which is shared with other lanes.

| processor | 44.1k/64 | 44.1k/128 | 44.1k/512 | 48k/64 | 48k/128 | 48k/512 | budget @48k/128 |
|---|---|---|---|---|---|---|---|
| compressor (RMS + key HP) | 0.196 | 0.188 | 0.192 | 0.212 | 0.207 | 0.253 | 1 % |
| gate (look-ahead 5 ms + key HP) | 0.196 | 0.141 | 0.142 | 0.159 | 0.156 | 0.151 | 1 % |
| limiter, sample peak | 0.070 | 0.069 | 0.064 | 0.076 | 0.073 | 0.074 | 1 % |
| limiter, true peak | 1.039 | 0.998 | 0.976 | 1.090 | 1.060 | 1.066 | 3 % |

All are within budget.

## Review
senior-engineer (sonnet), once, on the key-buffer, latency and true-peak design: **"Proceed with changes."**

Accepted and done:
- **Blocker 1:** `setInsert` now re-plans PDC on a latency change, not only on a type change.
- **Blocker 2:** one latency formula everywhere, and the Fx latches its state on a latency change. Look-ahead and mode are not automatable.
- The key filter and RMS state reset on a key-source or connection change.
- The look-ahead clamp is tested at 44.1/48/96/192 kHz.
- True peak is tested at 44.1 and 96 kHz.
- The sample-peak path is checked bit-identical against the reference.
- `KeyIn` is documented as delay-compensated (for SC2).

Deferred, noted only:
- **Shared static coefficient tables.** `TruePeak` could use them instead of its per-instance `std::array`. Each `Fx` carries about 4.6 KB of true-peak state, around 1.8 MB over 390 positions. It is inside the locked engine block, with no budget constant failing.
- **Fade-through-dry on a look-ahead change.** Today it restarts clean, a one-time discontinuity on a setting change that is not automatable.
- **A key-source change mid-play** also restarts the detector clean.

## Not done / follow-ups (already queued)
- Editor UI, strip exposure, help page and tutorial: 3589i (UI-builtin-fx-editors-dynamics-time).
- Key routing between tracks: DAW-GAP-SC1/SC2 (proposed tasks).
- `insertParam` automation for `keyHighPass` and `hysteresis`: 3589g.
- G4 note table: still not edited by me (it has manager edits). Facts to append:
  - compressor +3 params (9)
  - gate +4 params (10)
  - limiter +1 param (4)
  - no music format bump: canonical short form instead

## Files
- **Native:** `native/audio-service/src/Dsp.h`, `native/audio-service/src/Loudness.h`, `native/audio-service/src/RtEngine.h`, `native/audio-service/test/dsp_test.cpp`
- **Shared and renderer:** `src/shared/audioInserts.ts`, `src/renderer/src/components/music/InsertStrip.tsx`
- **Presets:** `assets/music/presets/inserts/factory.{vocalleveler,drumbusglue,basseven,drumgate,mastertp,streamtp}.json`, `assets/music/presets/bank-index.json`
- **Docs:** `docs/THIRD-PARTY-AUDIO.md`, `docs/MAP.md`
- **Tests:** `test/audioInserts.test.ts`, `test/presetsLoad.test.ts`, `test/native/audioRenderNative.test.ts`

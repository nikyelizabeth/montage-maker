# R12b-ME4-bus-os — bus format graph + oversampling (ME-4)

Agent: claude-opus
Result: partial (cp1 + cp2 done for the saturation; compressor/limiter oversampling -> planning/queue/3713b1-R12b-ME4-oversample-dynamics.md)

## Journey status
No journey stage changes. Music mix journey unchanged; the saturation gains an 8x choice (existing editor, generic option list).

## What / why
Touched modules: src/shared (music/busFormat.ts new, audioInserts.ts saturation oversample param + latency mirror,
offlineHelpPages.generated.ts regenerated), test/insertEditor.test.tsx (8x choice),
native/audio-service (Oversample.h new, Dsp.h saturation uses it, test/oversample_test.h new + one include/call in
dsp_test.cpp), docs/help/music/strip-de-esser.md (one sentence).

### cp1 — bus formats + up/down-mix rules (commit 858ac610c)
- `src/shared/music/busFormat.ts` (pure): six bus formats mono / 2.0 / LCR / 5.1 / 7.1 / 7.1.4 on the existing
  channelLayout registry (LCR added locally). One conversion matrix per format pair, built from `defaultRouting` so there is
  one rule set: same role 1; same-side surround stand-ins (second source -3 dB); folds C->L/R -3 dB, L/R->C -3 dB,
  side/rear/height -> side L/R -3 dB or -> C -6 dB; LFE dropped without an LFE destination; upmix never invents content.
  `conversionPeakGain` gives headroom (5.1->2.0 = 2.41, +7.7 dB); `applyBusConversion` never writes the source
  (originals never overwritten). `resolveBusGraph`: unique ids, known formats, no self-feed, no duplicates, no feedback
  loops, deterministic processing order, per-edge conversion, channel total, bounded (4096 buses / 65536 edges).
- Rules documented in the module header (no help page: no user-visible bus format UI yet).

### cp2 — oversampling + PDC latency (this commit)
- `native/audio-service/src/Oversample.h`: `mmdsp::Oversampler`, one cascade for 1x/2x/4x/8x around a per-sample function.
  New stage C (K = 5 half-band at 8x) with a 4x-rate hold so 8x rounds to whole base frames. Latency formula
  `oversampleLatency` in Dsp.h next to `latencyFor`: 0 / 43 / 50 / 53 frames at any sample rate.
- Saturation uses the cascade; p5 accepts 8 (`oversampleFactorFrom`). 1x/2x/4x output proven bit-identical to the old loop.
- `audioInserts.ts`: saturation Oversampling steps 1/2/4/8, `SATURATION_LATENCY_FRAMES` {1:0, 2:43, 4:50, 8:53}.
- RT safety: no allocation, no locks; fixed state per channel; tables built on the control thread (Fx/Oversampler ctor).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/busFormat.test.ts test/channelLayout.test.ts`: tests 27, pass 27, fail 0.
- `npm run typecheck`: clean.
- `npm run build:native`: ok (only the pre-existing C4244 warning in dsp_test.cpp line 80).
- `node --import ./test/ts-hooks.mjs --test --test-reporter=dot test/dspEngine.test.ts test/audioInserts.test.ts test/multibandNative.test.ts`: all pass (17 dots, exit 0).
- mm-dsp-test oversampling block (first run, before fixing an index bug in my symmetry check that read before index 0):
  - `1x/2x/4x/8x: reported 0/43/50/53 frames, measured impulse peak 0/43/50/53 frames` (latency reported == measured)
  - residual vs delayed input: 2x -125.9, 4x -130.1, 8x -107.8 dBFS (all below -100)
  - `stage C (K 5): stopband -102.2 dB, passband ripple 6.76e-05 dB`
  - `saturation 8x: reported 53, measured 53 frames`
  - aliasing 10 kHz +24 dB drive soft clip: -18 dBFS 4x -63.7 / 8x -98.8 dBc; -6 dBFS 4x -38.0 / 8x -52.4 dBc
  - after the fix the whole dspEngine test passes (above).
- `npm run test:native`: tests 128, pass 125, fail 1, skipped 2. The failure is `CLAP unit in the real plugin host ...`
  (clap_host_test.cpp:399 `FAIL: moved; size held (plugin cannot resize)`): a real editor-window geometry check in the
  plugin host process, which does not compile Dsp.h / Oversample.h. An earlier run (stopped at the 10-min background limit)
  showed the same check failing plus one wrong block "while the editor opened, moved, hid and closed". Both point to window
  placement on this desktop, not to the DSP change. Left as is: not quarantined, and not fixed here (outside this task).
- Full `npm test`: tests 5496, pass 5487, fail 1, skipped 8. The failure was mine (test/insertEditor.test.tsx pinned
  ['1x','2x','4x']); updated to include 8x, then insertEditor + offlineHelp + audioInserts all pass.
- `npm run build`: ok. Offline help regenerated (`npm run help:offline:gen`, 114 pages), docs/MAP.md regenerated.

## In-app checks
None: the Oversampling selector renders from the generic stepLabels list; no new screen. Visual check of the 8x choice is
left to the follow-up's editor shots (3713b1 cp3).

## Deviations
- Edited files outside the narrow Owns (Overlap-ok: yes): native/audio-service/src/Dsp.h (saturation -> Oversampler,
  latency formula), native/audio-service/test/dsp_test.cpp (include + call), src/shared/audioInserts.ts +
  test/audioInserts.test.ts (8x choice + latency mirror), docs/help/music/strip-de-esser.md. Needed to deliver the
  oversampling + PDC checkpoint; all bounded to the saturation/oversampling path.
- Bus formats live in src/shared/music/busFormat.ts (Owns pattern src/shared/**/busFormat*).

## Follow-ups
- planning/queue/3713b1-R12b-ME4-oversample-dynamics.md: compressor + limiter oversampling 1x..8x via the same cascade, UI +
  help + shots.
- Engine adoption of bus formats (multichannel buses) belongs to the surround/pan work (proposed 3616-F-surround-pan) and
  1.8.8 immersive.

## Codex decisions
- Coefficients reuse channelLayout `defaultRouting` instead of a second ITU table, so there is one rule set in the codebase.
- Stage C order K = 5 (not 3): shortest odd order whose measured stopband is below -100 dB over 0.445..0.5 fs8.

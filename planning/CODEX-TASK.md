Status: ready
Overlap-ok: yes (1.6.12 audio/native work, follow-up of 3713b)
Model: opus
Agents: claude-opus
Id: R12b-ME4-oversample-dynamics
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-ME4-bus-os
Owns: native/audio-service/src/Dsp.h (compressor/limiter oversampling only), native/audio-service/src/Oversample.h, native/audio-service/test/oversample_test.h, native/audio-service/test/dsp_test.cpp (one call line), src/shared/audioInserts.ts (compressor/limiter oversample params + latency mirror), test/audioInserts.test.ts, docs/help/music/strip-*.md, docs/help/music/effects.md, planning/reports/R12b-ME4-oversample-dynamics.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; saturation 1x/2x/4x output (bit-identical test must stay green); unrelated modules
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/dspEngine.test.ts test/audioInserts.test.ts test/multibandNative.test.ts; npm run test:native; full npm test + npm run build before the last commit

## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) R12b-ME4-oversample-dynamics cp1+cp2
Done: cp1 compressor oversampling, cp2 limiter oversampling (native + shared table/latency mirror; editor shows the choice through the generic path)
Next action: cp3 help pages (strip-compressor/limiter, effects.md, 8x CPU cost) + harness shot of each editor at 1366x768 in two themes, full npm test + build, report.
Failing: none (dspEngine + multibandNative + audioInserts + insertEditor 33/33, typecheck clean)
Files in progress (uncommitted): none

# Goal
Finish ME-4 oversampling: the compressor and the limiter get an Oversampling choice 1x / 2x / 4x / 8x through the shared
`Oversampler` cascade (native Oversample.h, landed in 3713b), with the latency reported to PDC from `oversampleLatency`.

## Checkpoints
1. Compressor oversampling (appended parameter, default 1x so old projects are bit-identical). Done when: mm-dsp-test shows
   reported latency == measured impulse latency at 1/2/4/8x, compressor output at 1x bit-identical to before (hash of the
   existing dynamics golden), offline == RT for 64/333 blocks, no allocation in render.
2. Limiter oversampling (appended parameter, default 1x; true-peak mode keeps working on top). Done when: latency
   reported == measured in sample-peak and true-peak modes at every factor, ceiling never exceeded, 1x bit-identical.
3. UI + help: Oversampling selector in the compressor/limiter editors (generic stepLabels path, Advanced tier), help pages,
   one harness shot of each editor at 1366x768 in two themes. Done when shots are Read and the help names 8x CPU cost.

## Manager decisions (made in 3713b)
- One cascade for all nonlinear built-ins: `mmdsp::Oversampler` (A K=21 at 2x, B K=6 at 4x, C K=5 at 8x, holds round each
  stage to whole frames). Latencies 0 / 43 / 50 / 53 frames at any sample rate; `SATURATION_LATENCY_FRAMES` mirrors them.
- Appended parameters default to 1x for existing processors (no change to saved projects or their sound); saturation keeps
  its 2x default.
- The compressor runs detector + gain computer + gain application at the oversampled rate (the nonlinearity is the gain
  modulation); keep the key-input/stereo-mode paths at base rate if oversampling them would change the M/S tests.
- Bus formats (busFormat.ts) are a pure model for now; engine/multichannel bus adoption belongs to the surround/pan task
  (proposed 3616-F-surround-pan) and the 1.8.8 immersive work, not here.

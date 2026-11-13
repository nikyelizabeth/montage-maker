# CODEX-REPORT — NATIVE-builtin-fx-master-latency-and-heavy-pool (3589aa)
Agent: claude-opus
Result: done

Journey: Music Studio mix → Music Video export. A Limiter on the Master no longer makes the exported mix start 72 samples (1.5 ms) late: the export starts on the song start, and live reports the delay as getPdc `outputSamples`. Delay/Reverb buffers return to the pool when removed or when their track is deleted, so moving them around a long session never runs out while at most 8 are in use. No journey stage regressed.

Full report (design, tests with real output, residual risks, deviations): planning/reports/NATIVE-builtin-fx-master-latency-and-heavy-pool.md

Tests:
- typecheck clean; build:native ok; build ok; test:pdc pass.
- mm-rt-test new fixtures pass at 0/1/3 workers:
  - master limiter: export == live shifted by 72, max |diff| 0;
  - 3-track null test still max |diff| 0 at 64/128/512 after the new pre-roll;
  - reverb moved across 12 tracks: 0 allocations, early claim refused, final layout bit-identical to a fresh engine, removed tracks' buffers reused.
- audioRenderNative 16/16: the real-service capture equals the export after `outputSamples`.
- Full npm test 4299/4303. The 1 failure is the pre-existing rt_test "queue stress and flood" thread-timing check, as in 3589a.

Deviation: native/audio-service/src/Dsp.h guard (3 lines, outside Owns). It makes a reverb that gets a different buffer reset its state, which reuse needs to be safe.

Follow-up: planning/queue/3589aab-NATIVE-output-latency-ts-and-master-plugins.md (TS PdcReport fields, pdcChanged on master chain change, master VST3 latency).

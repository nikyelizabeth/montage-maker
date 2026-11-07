# Mix engine foundations (MX-0, release 1.6.8)

Scope: `native/audio-service/src/RtEngine.h`, `Dsp.h`, `Main.cpp`. Tests: `native/audio-service/test/rt_test.cpp` (`npm run test:rt`).

1. **64-bit summing.** Master bus, outgoing-graph bus and group/aux bus inputs accumulate in `double`; one rounding to float at the output. No internal clipping (`testDoubleSumming`).
2. **Denormals.** `mmdsp::ScopedNoDenormals` (FTZ/DAZ) around `Engine::render`; `denormalGuard` switches it off for timing tests (`testDenormals`).
3. **Smoothing.** Track gain, pan and master glide at 1/256 per sample; send level changes go through the 128-sample graph-swap crossfade (`testSmoothing`). There is no separate trim parameter yet.
4. **Click-free switches.** Mute/solo use the gain glide; insert add fades in from dry, insert remove keeps running with its last parameters while wet glides to 0; wet == 1 passes the wet signal untouched so output is block-size independent (`testSwitchesClickFree`).
5. **Bad-output guard.** After each insert chain (track chains and the master chain) a block with NaN/Inf or a sample beyond +-1e4 (+80 dBFS) mutes that node (track node: silence; master chain: skipped), counts `nodeFaults` and sets `Engine::nodeFaulted(i)`. `Controller::setInsert` on that chain clears the fault and sets `Chain::flush`, which the audio thread uses to reset processor state (a NaN in a filter state would otherwise persist). The output stage replaces any remaining non-finite/extreme sample with 0 and counts `outputFaults`. Both counters are in `Stats` and in the engine stats reply (`nodeFaults`, `outputFaults`). Raw clip or instrument NaN in a track WITHOUT inserts is handled only by the output stage (the track is not muted). Decision: no UI notice yet; the counters are the notice surface for MX-1.
6. **DC offset protection.** `Engine::dcBlock`: one-pole high-pass (about 2 Hz) on both outputs after the master chain. On for the real service, off under `--test-hooks` (the harness uses DC sources and exact levels) and off by default for `Engine` instances in tests.
7. **Null tests.** An inverted copy cancels exactly; gain x constant-power pan law matches the closed form within 1e-6; offline render equals real-time (`testRoutingOfflineParity`) (`testNullTests`).

Real-time rules unchanged: no allocation, locks or IPC on the audio thread (`testNoAllocation` still passes).

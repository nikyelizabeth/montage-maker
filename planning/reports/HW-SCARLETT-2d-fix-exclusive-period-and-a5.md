# HW-SCARLETT-2d-fix-exclusive-period-and-a5
Agent: Claude
Result: partial (checkpoint 3 done with hardware evidence; checkpoints 1, 2, 4 -> queue/3499ula-HW-SCARLETT-2e-exclusive-period-clamp-soak.md)

## Journey status
N/A (hardware/engine task); no journey stage changed.

## Done (commit caf081f46 + this report commit)
- cp3 code: `measureRoundTrip` takes `inputChannel` (1-based, 1..64, default 1): `native/audio-service/src/Main.cpp` (parser, field list, `Engine::measureRoundTrip(int)`, atomic `roundTripInputIdx` read in the callback instead of the fixed `in[0]`; no allocation/lock added), `src/shared/audioProtocol.ts` (validator, field list, `MAX_ROUND_TRIP_INPUT`), `src/main/audioDevices.ts` (`measureRoundTrip(now, inputChannel = 1)`; channel 1 still sends the old message). The LNK1104 lock from the earlier session was gone; `npm run build:native` linked all targets.
- Tests: `node --import ./test/ts-hooks.mjs --test test/native/audioServiceV2.test.ts test/audioProtocolV2.test.ts test/asioDevices.test.ts` -> `tests 56, pass 56, fail 0`; `npm run typecheck` clean. New assertions: inputChannel 0 and 65 refused, 2 accepted on the null device.
- cp3 hardware (Scarlett Solo, Output R -> Input 2 cable, 44.1 kHz, via `planning/hw.ps1 check ... a5`, new `a5` mode in `planning/app/checks/hw-scarlett-wasapi-sweep.mjs`; also removed a stray shebang on line 2 that made the script fail to parse):
  | backend | buffer | latency | confidence | second best | recorded peak |
  |---|---|---|---|---|---|
  | wasapi-shared | 441 | 9547 samples = 216.49 ms | 0.92 | 0.482 | 1.0 |
  | wasapi-exclusive | 2048 | 11947 samples = 270.91 ms | 0.92 | 0.516 | 1.0 |
  Raw: `planning/hw-results/HW-SCARLETT-2-a5-wasapi-shared-1794608356656.json`, `...-a5-wasapi-exclusive-1794608365457.json`.
- Caveats: QUIET mode was not set up (agent session, other lanes may have been running), so these are latency/correlation readings, not soak data; recorded peak 1.0 means the input is at/near full scale (owner's gain setting, untouched). Exclusive 2048 round trip (270.9 ms) is larger than shared 441 (216.5 ms), consistent with 2048 frames = 46 ms per buffer stage.

## Not done
- cp1 exclusive callback timing / GetDevicePeriod, cp2 clamp exclusive buffers, cp4 A7 1 h soak (needs QUIET + LANE-B-IDLE), shared-mode xrun counter fix, UI picker for the round-trip input (the UI/IPC still measures input 1).

## Follow-ups
`planning/queue/3499ula-HW-SCARLETT-2e-exclusive-period-clamp-soak.md`.

## Manager: delete
none. (Observed, not mine: many planning/queue/*.md show as deleted in `git status`; I did not touch them.)

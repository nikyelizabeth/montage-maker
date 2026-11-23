# MX-racksc report
Agent: Claude
Result: partial (checkpoint 1 native core done; service wiring, UI, proof moved to queue/2300a11d-MX-racksd-service-ui-proof.md)
Harness: paused (NO-APP-HARNESS).

## What
- `native/audio-service/src/SourceHost.h`: new `RackInstrumentSource` (one `HostedSource` per rack track) + `SourceHost::addRack(track, links, error)` (1..4 hosted instruments, one `PluginInstrumentSource` kid per plugin slot). Uses `RackRoute.h` (`route`, `Voices`). Snapshot published by `publish()` through a lock-free triple buffer (no alloc/lock/IPC in the callback). `pluginStats()` counts rack kids.
- Design (no senior-engineer consult, documented in the follow-up): fan-out source instead of linked bus sources, so the track keeps one mailbox and the existing dispatch. Zone fade scales the forwarded velocity; layer gain (macro-folded) is the output gain of the layer's slot with a one-block ramp; note-off/CC/bend broadcast to every kid; voice-cap steals send note-offs to every kid.
- Deviation: the snapshot is published directly on the source (control thread) rather than through the graph path; the service wiring (follow-up cp1/cp2) calls `publish()` from the control thread.
- Tests: `native/audio-service/test/rack_instrument_test.cpp` (CMake target `mm_rack_instrument_test`) and `test/native/rackInstrumentNative.test.ts`.

## Evidence (real output)
- `cmake --build ... --target mm_rack_instrument_test` built; `planning/hw.ps1 test-native` run (runs the whole native list): `ℹ tests 130 / pass 128 / fail 0`.
- Rack test output: key 50: 0.25000; key 70: 0.12500; both: 0.37500; gain 0.0/0.5/1.0: 0.00000/0.12500/0.25000; cap 1: 0.25000 (dropped 1); `ALL PASSED`.
- `npm run typecheck`: clean.
- Not run (follow-up): UI test command from AGENT-PROMPT item 8 (no UI/command change here), full `npm test`, MAP regeneration.

## Not done (follow-up 2300a11d)
Checkpoints 1 (service/offline wiring, rackSet message), 2 (macro fold over the service), 3 (UI), 4 (protected/old-save/offline-preview proof).

Patent: nothing new (standard key/velocity zone routing, voice stealing); no third-party code.

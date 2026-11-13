# CODEX-REPORT — ST6b-ltc-timecode-chase-and-machine-link
Agent: claude-opus
Result: partial

Journey status: no user-visible change; no passing journey stage touched (sync is off by default and not wired into the app yet).

Full report: planning/reports/ST6b-ltc-timecode-chase-and-machine-link.md

Done (4 code commits + docs): native LTC codec (all rates, user bits, ±10 % varispeed, reverse, level/noise, dropout, 0 RT allocations), LTC reader/leader/loopback on the device callback with ltcSet/ltcPull (protocol 22), pure chase engine (lock, freewheel, jump threshold, varispeed vs jump, start + per-source offset, drift ppm), main TimecodeSyncPump with MTC via MidiSyncPump.onMtc, and docs/spec/timecode-sync.md (machine link, calibration, cabling, clock reference, tested vs not).

Checks: ltcNative 1/1, ltcService 1/1, audioServiceV2 26/26, timecodeChase 9/9, timecodeSyncPump 2/2, midiSyncPump+midiSync 14/14, typecheck clean, build:native ok. Full npm test/test:native/build not run (task continues).

Follow-up: planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md (+ 3587cb1-UIREVIEW-ST6c.md).

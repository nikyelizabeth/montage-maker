# CODEX-REPORT: DAW-ASIO2d-record-panel-measured-compensation

Agent: claude-opus
Result: done

Journey status: Music recording journey unchanged in steps. Takes are now lined up with the stored measured round trip for the open backend, driver, buffer and rate. Without a stored row they still use the driver report.

Full report: planning/reports/DAW-ASIO2d-record-panel-measured-compensation.md.

- Read-only route `audio:measuredRoundTrip` (main looks up `findMeasured` for the open key), plus a model helper `watchMeasuredRoundTrip`. The helper re-reads on mount, on device state changes and after Measure. RecordInputs calls `latencyIndicator(report, measured)`, and Stop passes that compensation to the take.
- Tests: recording + asioDevices 28/28; UI-layer ratchet 6/6; full npm test 3741/3738/0 fail/3 skip; typecheck clean; build ok; MAP regenerated.
- Harness `asio2d-record-latency.mjs`: 9/9. The rows were seeded in isolated data (no cable or input on this PC). Another buffer shows Reported; the open setup shows "Measured round trip 61.2 ms". Shot read.
- Still untested: real Scarlett loopback (no cable).

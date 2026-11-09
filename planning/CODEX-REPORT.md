# DAW-D16b — real-time bounce / freeze (EP-3)
Agent: claude-opus
Result: done

Journey status: freeze/bounce journey still passes (offline default unchanged); new stage "real-time bounce with Cancel" works in the built app (harness 7/7). No regression (npm test 3027 tests, 3026 pass, 0 fail, 1 skipped).

## Deliverables
- Native: protocol v8 `bounceArm`/`bounceRead`; engine-mix SPSC ring in the device callback, frame-exact via `RtEngine::blockPositions()`; locate/loop/overflow → `broken`. RT-safe (atomics only).
- Main: `RenderJobParams.realtime` + `AudioRenderJobs.captureRealtime` (progress, cancel, stall, no partial file, MMENC2 for protected); `src/main/realtimeBounce.ts` (stop, locate, arm latency-shifted window, live instruments, play / stop, disarm); `audio:derive:cancel`.
- Shared: `src/shared/music/realtimeBounce.ts` (forced mode for real-time-only/hardware inserts, latency = plugin latency + measured round trip, capture window).
- UI: "Bounce mode" Select + "Recording in real time…" + Cancel in InstrumentFreeze (IPC moved to `store/instrumentBounce.ts`).
- Help: docs/help/music/instruments.md "Offline or real-time bounce" + real screenshot.

## Evidence
- test:native 69/69 (new: real-time bounce file byte-identical to offline render; locate breaks it, no file). hw.ps1 test-rt: ALL PASSED.
- Unit: 28/28 in realtimeBounce/audioProtocolV2/derivedAudio/architectureScaffolding (parity with 376-sample latency, cancel, broken, stall, protected).
- Build ok; MAP regenerated.

Full report: planning/reports/DAW-D16b.md. Follow-up: planning/queue/3452b1-UIREVIEW-DAW-D16b.md.

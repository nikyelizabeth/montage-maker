Task: DAW-C3 · Result: partial

Changes:
- `native/audio-service/src/RecEngine.h`: `Window` (origin, punchIn, punchOut exclusive, loopStart/loopEnd) + `setWindow` validation; `process()` now keeps exactly [punchIn, punchOut) with integer arithmetic, splits blocks at the loop end, and starts one take per loop cycle (max 256, overflow flagged); `drainTakes` (runs never cross a take boundary), `takeCount`/`takeInfo`. Default window = old behaviour. Metering and clip latch are unchanged.
- `native/audio-service/test/rec_test.cpp`: punch exact at blocks 64/480/4096, punch on block edges and a one-sample punch, negative origin (count-in), loop takes at 64/480 (5 takes, exact content), loop+punch, window rules.
- `src/shared/music/punch.ts` (new): `planRecording` (punch/loop/pre-roll/count-in via `TempoMap`, overdub list, `destroysExisting: false`), `expectedTakes`, `toNativeWindow`.
- `test/punch.test.ts` (new), `test/recEngine.test.ts` (new test names asserted).

Commits: f832854 1.6.6 DAW recording: DAW-C3 (partial) punch in/out and loop recording core ...

Checks: `npm run build:native` ok; `test/recEngine.test.ts` 1/1 pass (includes the new native tests); `test/punch.test.ts` 9/9 pass; `npm run typecheck` clean. Full `npm test` not run (task: full suite in 3398 prep).

Agent findings: none consulted.

Deviations / open questions:
- Not done (follow-up): wiring into `Main.cpp` (`recStart` carrying the window, take boundaries and timeline positions in `recPull`/status, protocol position reports) and `RecordingSession`/`recordingStore` so takes are written per take through the DAW-C5 path. The engine never writes takes anywhere itself; nothing was written to a plain temp location.
- The engine keeps its own timeline counter (origin + frames processed, wrapped by the loop). It assumes the transport loops the same region; the service must start the transport and the engine together. Needs a decision when wiring: whether to read the transport position from `RtEngine` instead.
- Latency compensation is not applied here (`latencyIndicator.compensationSamples` stays for DAW-C7).
- HANDOFF/CHECKLIST not updated, since the step is not complete. `src/renderer/src/styles.css` was already modified before this run and was left out of the commit.

In-app checks: none (the ruler is not built; punch range display needs the UI step).

Manual checks needed: none yet. After the UI step: punch range on the arrangement ruler at 1920x1080.

# LIVE-blur-frame-model-pack-frame-path
Agent: Claude
Result: partial (cp1 + cp2 done; cp3 help page done, real harness screenshot not taken)

## What
Auto-framing now has a real frame path: renderer proxy -> `live:track` IPC -> main `TrackService` -> its own tracker utilityProcess -> YuNet -> `SubjectBox` back.

## Design (senior-engineer consulted once; findings accepted)
- Separate worker (`trackWorker.ts`), NOT the CLIP index worker: no queueing behind embeddings; one frame in flight, extra frames answered null.
- The worker never opens model paths: main verifies the pinned YuNet file (size + SHA-256, again in memory) and hands the bytes in `init` (keeps the worker invariant in worker.ts).
- `live:track` validated in main (integer w<=320, h<=640, byteLength == w*h*4, `protected:true` refused), per-sender rate limit (>=120 ms) and one in flight per sender, result clamped to finite 0..1. Null for locked, decoy (`DECOY_REPLIES['live:track']`), flag off, model missing (negative cache 5 s).
- Worker stopped on lock/decoy (`stopAiForLock`), model removal, quit path via lock, and `live:track-stop` (renderer unmount / model change). Late replies after a stop are discarded (generation check).
- Renderer proxy (`store/liveTracker.ts`) never blocks: answers the held box (max 500 ms) at once, sends a 320 px copy at most every 200 ms; reset on privacy curtain; Library image sources never sent (`setBlocked`).
- Tracker passed to `LiveEffectsHost` only when the face model is installed; otherwise the existing honest notice.

## Files
New: src/main/index/{trackService,trackWorker,trackMain}.ts, src/renderer/src/store/liveTracker.ts, test/live-track-service.test.ts.
Changed: src/main/index.ts (live tracker only), src/main/decoy.ts, src/preload/index.ts, src/renderer/src/store/liveService.ts, LiveWorkspace.tsx, docs/help/live/README.md.
Note: liveTracker.ts/liveService.ts/decoy.ts/trackService files are outside the task's `Owns:` literal list but are the renderer proxy / decoy gate checkpoint 2 and the review require.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/live-track-service.test.ts test/live-yunet-provider.test.ts test/live-framing.test.ts`: 20 tests, 20 pass, 0 fail.
- `test/live-ipc.test.ts test/live-privacy.test.ts test/live-blur-effects.test.ts`: 19 pass, 0 fail.
- `npm run lint:boundaries`: only pre-existing warnings.
- Full `npm test` / `npm run build` not run (task stays open; run on final commit).

## Not done
- Checkpoint 3 real harness screenshot with the model installed: needs the pinned face model + ORT runtime downloaded (network, owner opt-in) and the app harness via hw.ps1; not available in this session. Queued as 1200cca. Real-camera accuracy: hardware unverified.
- Tracker memory/CPU not measured (senior-engineer asked to record this).
- No real-worker (utilityProcess + real ORT) integration test; unit tests use a fake worker.

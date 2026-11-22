# LIVE-tracker-track-reply-timeout

Agent: Claude
Result: done (hardware unverified for real cameras; the drawn test face is detected, a real face was not tried)

## Root causes (three defects, found by tracing the real worker + service in the harness)
1. **Respawn on every frame** (`src/main/index/trackService.ts`): `track()` ran `this.starting ??= this.start()` on every call, even with a live worker. Each frame spawned a new worker and bumped `generation`; the running frame's reply was then dropped as stale (`onReply` generation check) and the request hit the 2 s timeout, which stopped the worker, and the loop repeated. This is the `281, 2004, 299, 2011 ...` series. The worker itself answered in ~50 ms (worker trace: init 290 ms, track ~50 ms).
   Fix: start only when `!this.worker`.
2. **Timer could kill a newer worker**: a request's timeout called `stop()` on whatever worker was current. Now it stops only the worker generation it was sent to; a request on a stale handle resolves `'error'` without posting.
3. **Wrong model input size** (`src/shared/live/yunetTracker.ts`): the pinned YuNet has a fixed 640x640 input; the adapter fed 320x320 and ORT rejected every run (`Got invalid dimensions ... index: 2 Got: 320 Expected: 640`, seen once errors were surfaced). Now 640. The frame is also **letterboxed** (aspect kept, zero padding) instead of stretched into a square, and the box is mapped back to frame fractions (`letterbox()`), because a stretched 16:9 face is squashed.

Diagnostics added (manager decision): worker now answers `ok:false` on any error (rgba normalised to Uint8Array, 1.5 s in-worker guard below the 2 s service timeout, one warm-up inference inside `init`); the service reports the error text (max 200 chars, no pixels/paths) through `onDiag`, logged as `live-track-error` in the security-safe diagnostics log. An error reply no longer kills the worker.

## Commits
See CODEX-LOG line / git log (`LIVE-tracker-track-reply-timeout`).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-track-service.test.ts test/live-yunet-tracker.test.ts test/live-yunet-provider.test.ts test/live-yunet.test.ts` -> 20 tests (9 service incl. 3 new: error reply keeps worker + reports diag, one worker serves many frames, late timeout of a stopped worker never kills the new one), all pass, 0 fail. The tracker test was updated for 640 input and the letterbox mapping.
- `npm run typecheck` clean.
- Not run before the new service tests: I did not first run them against the old code (the first two new tests were written after the cause was proven from the harness trace), so "fails before the fix" is shown by the harness series below, not by the unit tests.
- Full `npm test` not run (task scope is small; manager rule: full run at the last commit of a stage).

## In-app check (real app, isolated data, `planning/hw.ps1 check planning/app/checks/live-auto-framing.mjs`, after `npm run build`)
All checks PASS, including "window moved: face centroid is nearer centre than raw 0.25/0.75" (left 0.375, right 0.625).
- Probe: `window.api.live.track` on the 320x180 drawn face at x=0.25 returned `{cx: 0.2525, cy: 0.527}` six times (correct centre).
- 150 calls at 5 Hz: n=150, **hits=150**, p50 45.3 ms, p95 52.7 ms, max 63.3 ms, mean 46.2 ms, elapsed 30.0 s. Series is flat (no 2 s spikes, no respawns).
- Tracker worker working set: 77 MB (Get-CimInstance, utility process).
- Synthetic face: the first drawn face (small flat disc) was not detected by YuNet even once the pipeline worked (fast `null` replies, hits 0). Following the task text I improved the drawn face (larger, shaded skin, ears, brows, neck) and left the thresholds (minScore 0.6) alone. This is a test fixture change only.

## Files
- src/main/index/trackWorker.ts, trackService.ts, src/main/index.ts (onDiag wiring), src/shared/live/yunetTracker.ts
- test/live-track-service.test.ts, test/live-yunet-tracker.test.ts
- planning/app/checks/live-auto-framing.mjs, planning/app/shots/live-auto-framing-follow-{left,right}-1366x768.png
- docs/help/live/README.md, docs/help/live/images/live-auto-framing-follow-face.png (copied with `npm run help:shot`)
- docs/MAP.md (regenerated)

## Not done / risks
- Real-camera accuracy, lighting, multiple faces: hardware unverified. YuNet detected a drawn face only after it was made face-like; that says nothing about real cameras.
- The harness calls `window.api.live.track` from the same webContents as the workspace's own tracker (same sender id), so the two share the per-sender rate limit/in-flight gate; harmless for this check (150/150 hits) but worth knowing when reading timing.
- Warm-up uses a flat 64x64 frame; if a future model needs a different first-run shape the init will fail with a logged error rather than hang.

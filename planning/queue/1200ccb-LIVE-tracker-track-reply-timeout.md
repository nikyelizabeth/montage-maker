Status: queued
Model: sonnet
Id: LIVE-tracker-track-reply-timeout
Release: 1.7.0
Lane: A
Size: small
Depends: LIVE-blur-frame-path-harness-shot
Owns: src/main/index/trackWorker.ts, src/main/index/trackService.ts, src/shared/live/yunetTracker.ts, test/live-track*.test.ts, planning/app/checks/live-auto-framing.mjs, docs/help/live/images/*, docs/help/live/README.md, planning/reports/LIVE-tracker-track-reply-timeout.md
Must-not-touch: encryption, key vault, RT audio, export defaults

## Goal
With the pinned YuNet model installed, the real tracker worker never returns a box: init succeeds (~280 ms) but the first `track` op gets no reply within the 2 s request timeout, so TrackService stops the worker, negative-caches for 5 s, and repeats (evidence: planning/reports/LIVE-blur-frame-path-harness-shot.md, call series 281, 2004, 299, 2011 ...; 0 hits in 150 calls). Find the cause and fix it so Auto-framing follows a face.

## Manager decisions (already made)
- Fix inside the existing tracker worker design; no new process or IPC. Keep all gates (flag, decoy, lock, protected refusal, pinned-hash re-check) intact.
- Diagnose first: make the worker reply `ok:false` with the error on any exception in the message handler (including structured-clone/typed-array handling of `rgba` across utilityProcess postMessage) and log the reason through the existing security-safe path (no pixels, no paths). Likely suspects: rgba arrives as a non-Uint8Array view or plain object after the utilityProcess clone, a first-inference cost above 2 s, or a throw inside `tracker.track` outside the try.
- If the cause is a slow first inference, run one warm-up inference in `init` (not in the first user frame). A longer first-request timeout is acceptable but must stay bounded.

## Checkpoints
1. A unit test that reproduces the cause with a fake worker (reply missing / throw), asserting `ok:false` is returned quickly. Done when the test fails before and passes after the fix.
2. Fix. Done when `node --import ./test/ts-hooks.mjs --test test/live-track*.test.ts test/live-yunet.test.ts` passes and typecheck is clean.
3. Re-run `planning/hw.ps1 check planning/app/checks/live-auto-framing.mjs` (after `npm run build`). Done when hits > 0, the "window moved" check passes with the synthetic face, and a follow-the-face shot is copied to docs/help/live/images and referenced in the Auto-framing help section. If YuNet genuinely does not detect the drawn face, improve the synthetic face (not the thresholds) and say so.
4. Update the report with real timing and working-set numbers (hardware unverified for real cameras).

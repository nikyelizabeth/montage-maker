# LIVE-blur-frame-path-harness-shot

Agent: Claude
Result: partial (hardware unverified; follow-up `planning/queue/1200ccb-LIVE-tracker-track-reply-timeout.md`)

## What was done
- New harness check `planning/app/checks/live-auto-framing.mjs` (isolated data via startFresh, run through `planning/hw.ps1 check`). It adds a camera source, turns Auto-framing on through the real checkbox, clicks **Download face model** (user opt-in path), waits for the install, then feeds a synthetic face (drawn, hardware unverified) at x=0.25 then x=0.75 and measures the face centroid on the preview canvas.
- The model download worked in this environment (pinned ORT + YuNet files verified and installed), so no "needs owner".
- Help: `docs/help/live/images/live-auto-framing-missing-model.png` (copied with `npm run help:shot`) referenced in the Auto-framing section of `docs/help/live/README.md`. It shows the real missing-model state (Auto-framing on, Download face model button, picture unchanged).

## Findings (real output)
Auto-framing does NOT follow the face yet:
- Probe: `[null,null,null,null,null,null]` from `window.api.live.track` on a 320x180 synthetic face.
- Preview canvas face centroid stayed at the raw position: left 0.25, right 0.75 (check "window moved" FAIL).
- 150 calls at 5 Hz over ~60 s: hits 0. Per-call ms series: `281, 2004, 299, 2011, 282, 2007, ...` then `1,1,1...` (5 s negative cache), then `2008, 282, 2004 ...`.
  Reading: worker init succeeds (~280 ms); the first `track` op gets no reply inside TrackService's 2 s request timeout, the service stops the worker and negative-caches 5 s, then repeats. This points at a defect in `trackWorker.ts`/`trackService.ts` (reply never sent: exception outside the handler's try, rgba shape after utilityProcess clone, or first-inference cost > 2 s). It is not a "synthetic face not detected" result, because a detection miss would return a fast `null` reply, not a timeout. That is an inference; the cause is not yet proven. `src/` was out of this task's scope, so it is queued as 1200ccb.

## Measurements (checkpoint 2, no threshold)
Synthetic frames 320x180, 150 calls at 5 Hz, real worker, with the timeout loop above (so they describe the failing state, not a healthy tracker):
- n=150, hits=0, p50 0.7 ms, p95 2010.7 ms, max 2016.8 ms, mean 398 ms, elapsed 60.3 s (longer than 30 s because each timeout adds 2 s).
- Tracker worker working set: 77 MB (Get-CimInstance on the utility process; measured while the worker was alive after init).

## Commands and output
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/live-auto-framing.mjs` -> exit 1; PASS: workspace, add scene, camera source, auto-framing enabled, missing-model shot, model installed via opt-in download, subject visible on canvas, timing measured, working set recorded; FAIL: "window moved".
- `npm run build` ok (needed: the earlier out/ build predated the tracker commit, `window.api.live.track` was missing).
- `npm run typecheck` clean.

## Files
- planning/app/checks/live-auto-framing.mjs
- planning/app/shots/live-auto-framing-{missing-model,follow-left,follow-right}-1366x768.png, live-auto-framing-results.json
- docs/help/live/images/live-auto-framing-missing-model.png, docs/help/live/README.md

## Checkpoints
1. Harness check: partial (UI enable + download + shots done; face-following not shown because of the worker defect).
2. Measurement: done, with the caveat above.
3. Help screenshot: done for the missing-model state; the follow-the-face shot waits for 1200ccb.

## Not done / follow-up
- 1200ccb-LIVE-tracker-track-reply-timeout (diagnose + fix, re-run this check, add follow shot).
- Real-camera accuracy: hardware unverified.

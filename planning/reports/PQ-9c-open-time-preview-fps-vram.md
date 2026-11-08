# PQ-9c open-time / preview fps / VRAM
Agent: Claude
Result: partial

## What
- `planning/app/checks/lib/fresh.mjs`: new optional `opts.args` (extra Chromium flags, harness only; no app code changed).
- `pq9b-preview-fps.mjs` now launches with `--disable-renderer-backgrounding --disable-background-timer-throttling --disable-backgrounding-occluded-windows`.
- Real run (hw.ps1 check): `{"stalled":false,"projectFps":30,"secs":3.00,"mediaSecs":0.499,"calls":123,"exactCalls":120,"distinctFrames":15,"distinctFramesPerSec":4.995,"loopCallsPerSec":40.96,"worstGapMs":4.5}` then `PASS`.
- Throttling is gone (worst gap 4.5 ms vs ~1 s before) but the media clock still advanced only 0.5 s in 3 s: playback waits on decoder/clock in the harness, so 5 fps is not a valid figure. `budgets.json` `preview.fps` reason updated; still unmeasured.
- Not done: clean open time and VRAM during preview/export (need an in-app open hook and a project-driving sampler; per task, no further follow-ups).

## Tests
- `npm run bench:budgets`: `25 metrics, 5 unmeasured, 0 failing`
- `npm run typecheck`: clean (tsc --noEmit, no output)

## Follow-ups
None (task says stop here). Possible later: investigate why harness playback clock runs at ~1/6 realtime (decoder startup vs real defect) — worth a look as a product question, not a benchmark one.

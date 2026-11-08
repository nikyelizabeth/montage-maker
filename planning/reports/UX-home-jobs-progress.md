# UX-home-jobs-progress
Agent: Claude
Result: done

## What
- `jobPercent(job): number | null` in `src/shared/jobs.ts`: render = measured `render.fraction`; extract = bytes/totalBytes (null if total unknown); convert/split/audio-render = (done+skipped)/total; null when no total. Never invented.
- App.tsx maps jobs to `{status,title,percent}` for HubView; HubView Jobs card shows name, `NN%` and a `.progress` bar (token colours) for running jobs only; unknown percent shows the status word, no bar.
- Home CSS: row wraps, `.hub-job-bar` 6px.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/job-percent.test.ts`: tests 4, pass 4, fail 0.
- `npm run typecheck`: clean. `npm run build`: ok.
- Harness `planning/app/checks/ux-home-jobs-shot.mjs` (real 3,000-photo convert job): PASS row text "Photos → PNG, JPEG or WebP · 3,000 files15%", aria-valuenow 15, bar width 15%.
- Shot: planning/app/shots/fixtures/home-jobs-progress.png (Mirage 1440x900). Full `npm test` not rerun (small task, no shared behaviour changed).

## Not done
- Light/HC shots of the row (token-based; unchanged colour logic).

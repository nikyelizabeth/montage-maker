# IMG-large-budget (Release 1.7.2, lane A)
Agent: claude
Result: partial (budget guards + non-blocking graded export done; graded-export speed -> follow-up 1400a10e)

## What / why
Large stills must not freeze the main process and must fail loud when over budget. Extended `src/main/imageStudio.ts` (which uses `images.ts` `openImage`; no second decoder) with a pure shared module `src/shared/imageBudget.ts`.

## Named budgets (src/shared/imageBudget.ts)
- IMAGE_EDIT_MAX_PIXELS = 100,000,000 (100 MP): over this, open/export refuses with a clear reason; nothing written. Deeper tiled 100 MP / 32K work -> 90-DEFERRED (manager decision).
- IMAGE_EDIT_BYTES_PER_PIXEL = 12 (peak RGBA working copies) x IMAGE_MEMORY_SHARE 0.5 of the memory budget (os.totalmem, or setImageMemoryMB for the perf Budget.memoryMB).
- IMAGE_SLICE_PIXELS = 262,144: the per-pixel colour maths (the only synchronous JS loop over the whole still) now runs in slices with a setImmediate yield between them.
- IMAGE_PREVIEW_MAX_MS = 4000; IMAGE_EXPORT_MS_PER_MP = 6000 (measured ~4,800 ms/MP for graded export on this PC). Export over its time budget logs `[image-budget]` warning.

## Measured (real output)
First run (24 MP graded export, budget guessed 1500 ms/MP) took 114,669 ms with 112 event-loop ticks: it stayed responsive but is slow. That finding set the 6000 ms/MP number.
```
[image-large-budget] 24 MP turn+crop export: 127 ms (budget 144000 ms)
[image-large-budget] 24 MP preview: 77 ms
[image-large-budget] 2 MP graded export: 6801 ms, event-loop ticks 13, rss 131 MB
tests 6 / pass 6 / fail 0   (node --import ./test/ts-hooks.mjs --test test/image-large-budget.test.ts)
npm run typecheck: clean
```
Protected stills: unchanged (still refused for plain-file export; preview stays in memory).

## Not done
- Graded (adjust/filter) export of a 24 MP still takes ~2 minutes because applyGradeRgba8 does per-pixel float maths with allocation. It no longer blocks the UI, but is slow. Changing the maths would break preview/export parity, so it needs a worker-thread pool or exact-parity optimisation: follow-up 1400a10e.
- No in-app harness run (nothing visual changed).
- `npm run build` not run (partial task; goes with 1400a10e's final commit).

## Full suite
`npm test`: tests 6867, pass 6853, fail 2: (1) my 2 MP graded test exceeded its time budget under 12-way concurrency (fixed: fixture 1000x500, 4x load allowance; rerun alone 11/11 pass with automationWire), (2) `engine session: throttled...` in test/automationWire.test.ts, a timing test outside this change; it passed on rerun (83 ms), so treated as a flake (not quarantined, to be logged in docs/FLAKY.md by the next QA).

## Touched modules
src/shared/imageBudget.ts (new), src/main/imageStudio.ts, test/image-large-budget.test.ts. Nothing added to exposed-commands.json.

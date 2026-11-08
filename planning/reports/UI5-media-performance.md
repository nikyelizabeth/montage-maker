Task: UI5-media-performance · Result: partial

Changes:
- `src/renderer/src/thumbQueue.ts` (new): bounded (6) newest-first queue; jobs cancelled before start never run, started ones have their result ignored.
- `src/renderer/src/components/Thumb.tsx`: thumbnail requests go through the queue; unmount (scrolled out of the grid) cancels. The 120 ms flash-past debounce is kept.
- `test/media-perf.test.ts` (new): 5,000-item budget test (filter, flatten/group, select-all id resolution, each < 500 ms), queue behaviour test, mounted-card count test.

Already in place, so left unchanged: `VirtualGrid`, memoised `Card` with ref-based handlers, `useSelection` "all minus excluded" model.

Commits: b962f78 UI 1.6.2: UI5-media-performance Bounded cancellable thumbnail queue and 5,000-item perf test

Checks: typecheck clean. media-perf.test.ts 3/3 pass. Full `npm test`: 1620 tests, 1619 pass, 0 fail (1 skipped). `npm run build` OK.
Timings at 5,000 items: filter 1.7 ms, flatten 2.0 ms, grouped flatten 2.2 ms, select-all id resolution 1.0 ms. Mounted cards ≈ 54 of 5,000.

Deviations / open questions:
- Not done: in-app measurement of first paint, scroll fps and memory at 5,000 items (no 5,000 fixture; `tm/many` has 3,000). No before/after recorded for those.
- Queue effect on real scrolling verified by unit test only.

In-app checks: none
Manual checks needed: scroll quickly through a very large project and confirm thumbnails fill for the visible area; optionally supply a 5,000-item fixture for fps/memory.

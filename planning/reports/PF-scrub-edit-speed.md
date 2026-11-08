Task: PF-scrub-edit-speed · Result: partial (targets not met; recorded as known limitation, as the task allows)

Changes:
- docs/spec/2026-11-04-editing-performance-targets.md: re-measure numbers and the known-limitation text for the release notes.
- docs/ROADMAP.md: 1.6.25 row notes the carried-over performance items.
- No source code changed.

Commits: 9ab6fd8 Performance: re-measure scrub and edit step, record known limitation for 1.6.25

Checks:
- npm run typecheck: clean.
- npm test: 1766 tests, 1765 pass, 0 fail (1 not counted as pass, presumably skipped).
- npm run build: ok (run before the measurement).
- perf-edit-run.mjs base (i9-10900K): scrub p50 108 / p95 179 ms (target 100); whole-timeline edit step p50 59.4 ms = 16.8/s (target 30); undo 110 ms, redo 100 ms; playback 0 dropped at Full and Auto.

Agent findings: none consulted.

Deviations / open questions:
- The earlier ED-PERF profile (in the spec) had already found little main-thread work (Immer drafting, indexed `locate`). The remaining time is the browser seeking and decoding 12 video elements to the exact frame. I found no safe renderer-side fix in this task (skipping seeks risks stale frames; the real levers are proxy GOP length, fewer simultaneous seeks, or holding the previous frame while seeking). I did not profile further or change code. Carried to 1.6.25.
- The edit step is the worst case (Ctrl+A, all 1,200 clips nudged); a single-clip edit is cheaper but was not measured.
- Because no code changed, no new tests were added.

In-app checks: perf-edit-run.mjs base (numbers above); results in planning/app/shots/perf-base.json and perf-base.png.

Manual checks needed: none.

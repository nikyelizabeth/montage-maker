# PQ-9b-budget-instrumentation (final)
Agent: Claude
Result: partial

## Measured and recorded (docs/benchmarks/budgets.json)
- Item 6 cold start: `npm run bench:coldstart`, warm-cache start 923 ms. The cold (post-reboot) value comes from the runner later.
- Item 2 idle VRAM: 253.7 MiB.
- Item 3 cache total after fixture export: 0.8 MiB. The export failure that blocked it was the harness defaulting video media to kind image (fixed in dd9700b).
- Item 5 installer 246756692 B, unpacked 852901596 B (903b8b9).
- Item 4 (PL-2): `pq9b-video-only-no-services.mjs` passes for start, library import and a real video project export (empty spawn log, no helper processes).

## Not measured (reasons in budgets.json)
- Item 1 clean project open time: only 9.8 s including app relaunch, so no clean number.
- Preview fps: `pq9b-preview-fps.mjs` ran twice with inconsistent results (15.2 and 5.3 frames/s). The clock stalled and render calls were about 1 s apart, so the harness window looks throttled. No number recorded.
- VRAM during preview/export depends on the preview harness, so it is not measured either.

## Checks (real output)
- `npm run bench:budgets`: 25 metrics, 5 unmeasured, 0 failing.
- `npm run typecheck`: clean.
- `npm test`: tests 2374, pass 2373, fail 0, skipped 1.

## Follow-ups
Needs a visible, focused or non-throttled harness window plus an in-app open hook for open time, preview fps and VRAM during preview/export. Planned as a new queue file just after this one.

Pre-existing dirty files (planning/app/checks/codex-*.mjs and a help png) were not mine and were not committed.

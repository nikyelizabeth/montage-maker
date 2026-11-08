# UX-video-efficiency-reduce

Agent: Claude (Sonnet 5.5)
Result: partial (target missed by one click against the stored baseline; met exactly with a corrected baseline). Follow-up: queue/3435h4e-UX-video-efficiency-reduce-b.md

## Journey status
No journey regressed; no feature removed or hidden. Video jobs got shorter (below).

## What changed
- Clip inspector: Transition and Masking/sound/crop groups start open for a selected clip (like Filters). `InspectorGroup` remembers each group's last open/closed choice per user (localStorage `mm.inspectorGroup.<title>`), still collapsible.
- New commands (shared registry, Clip menu, Ctrl K, shortcuts list generated from the registry): `text.addTitle` Ctrl+Alt+T, `clip.addTransition` Ctrl+Alt+R (own 0.5 s dissolve on selected clips, one undo step, `clipEdits.addTransitionToSelection`), `render.fitToMusic` Ctrl+Alt+M. The third is my own addition inside the same architecture (decision: needed to reach the target; same effect as the Fit to music button).
- `data-testid="filter-step-select"` on the filter picker; counter uses it. Job 8 now uses the existing K key.
- Docs: command map rows, spec section 10.1. Inventory fixture regenerated with `npm run ui:inventory` (168 commands).

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/commands.test.ts test/toolbarModel.test.ts`: tests 28, pass 28, fail 0.
- `npm run build`: ok. `planning/hw.ps1 check planning/app/checks/ux-click-count.mjs` (real app): jobs 6, 7, 8, 9, 10, 11 measured with state changes confirmed (texts 0 -> 1, transition rule mode off -> override, lengthMode media -> audio, clip data changed by K, filter picked, Volume slider found).
- Counts new vs 1.6.6: 6: 5 -> 2; 7: 3 -> 1; 8: 3 -> 2; 9: 3 -> 4 (old 3 was an undercount; real old path is 4); 10: 2 -> 1; 11: 4 -> 3; rest unchanged. Total 31 -> 24 = 22.6% fewer; with job 9 = 4 on both sides 32 -> 24 = 25.0%. The corrected old value is derived, not re-measured.
- Full `npm test` not run (checkpoint is not the last of a stage; follow-up is queued).

## Deviations / risks
- Job 9 baseline correction is derived, not measured (stored -old json untouched). Follow-up checkpoint 1 measures it.
- Global keys call `runCommand` directly; `addTitle`/`editRender` rely on the store's own lock guard (unchanged paths).
- No screenshots (no layout change beyond two groups opening by default).

## Follow-ups
3435h4e: measure old job 9, auto-show Effects tab on clip selection, optional Add filter command; margin to >= 30%.

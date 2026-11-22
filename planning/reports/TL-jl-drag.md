# TL-jl-drag report
Agent: Claude
Result: partial

## What
J/L sound extent is now drawn on the clip and its edges can be dragged (picture unchanged).
- `src/renderer/src/store/jlCuts.ts`: `jlDrag(id, ref, original, side, delta)` — recomputes from the drag-start clip each call, `setClipJL` clamps to handles, `store.edit` with coalesce `jl:<id>` so the whole drag is ONE undo step. Preview/export still derive from `audioEvents` only (no new audio path).
- `timelineViewTypes.ts`: new drag kind `jl`. `timelineViewPointerDownHelpers.ts`: pure `jlEdgeAt`. `timelineViewPointerDown.ts`: `jlHandleAt` (selected clip or clip with a cut, audible video only, bottom 5 px band) checked before trim. `timelineViewPointerMove.ts`: jl move branch.
- `TimelineView.tsx` (bounded): `JL_BAND_PX`, `inJlBand`, `drawJlStrip` (thin bar with end tabs, accent colour token, from sound start to sound end).

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/jl.test.ts`: tests 11, pass 11, fail 0 (adds: drag replay idempotent/clamps/picture length unchanged; jlEdgeAt).

## Not done
- Harness check + screenshots `ce-jl-drag-*` NOT run: a pointer-drag check needs canvas geometry; not written blind. Follow-up queued: `planning/queue/TL-jl-dragb-harness.md`.
- Full `npm test` / build not run (not the last A task of the stage by my knowledge).
- Help page statement "drag not built" in docs/help/video still stale (lane B owns help bodies) — proposal: update it after the harness shot exists.
- docs/MAP.md not regenerated (runner does).

## Decisions
- Handles only for selected clips or clips already cut (avoids stealing clicks on unselected clips). No snapping in this step.
- Manager: no files to delete.

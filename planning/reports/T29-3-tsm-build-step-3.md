# Report

Task: T29-3-tsm-build-step-3 (plan task A3) · Result: done

## Changes
- `src/shared/timelineView.ts` (new): `TimelineViewState` (zoom, scrollX, hiddenRows, rowStep, labelW 46-240, density, expanded), strict bounded `parseTimelineView`, `clampLabelW`, `stepForHeight`, `sameTimelineView`, `pruneOrder` (LRU ~200 projects).
- `src/shared/uiSync.ts`: `UiState.timelineView`, `emptyUi`, `UI_WRITABLE` + `parseSet` entry.
- `src/renderer/src/store/timelineView.ts` (new): per-project hashed local-storage key, debounced write, memory only when unsaved; pop-out router/remote apply.
- `src/renderer/src/store/uiSync.ts`: editor follows project path, publishes `timelineView`, applies the pop-out's validated intent (sender skipped).
- `src/renderer/src/store/viewUi.ts`: pop-out mirrors the editor's copy and sends changes as a `timelineView` intent.
- `src/renderer/src/components/TimelineView.tsx`: label width now state; zoom/hiddenRows/rowStep/density/expanded from the store (same setter names); scroll restored at mount and saved 250 ms after it settles; two grips (label-column edge, header bottom = row height; drag, arrow keys, double-click resets).
- `src/renderer/src/styles.css`: `.tl-grip*`.
- `test/timelineView.test.ts` (new, 7 tests), `test/uiSync.test.ts` (key list).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

## Commits
7c6f8d4 TSM: plan task 3: resizable tracks and label column, shared timeline view state

## Checks
- `npm run typecheck`: clean.
- `test/timelineView.test.ts` + `test/uiSync.test.ts`: 11/11 pass (one existing assertion, the `emptyUi` key list, updated for the new key).
- Full `npm test` / `npm run build`: not run (not a stage-end task).

## Agent findings
None consulted.

## Deviations / open questions
- Row-height handle uses a continuous (fractional) `rowStep`; `rowStep` is kept as the plan says.
- Scroll is applied at mount only; a live scroll in one window is not mirrored into the other.
- Save As starts from default view state (the key is the new path).
- Export is untouched; all of this state is view-only.

## In-app checks
None run (not a stage-end task; the plan puts the screenshots in A5). Nothing about the look or feel of the grips is claimed.

## Manual checks needed
- Drag the label-column edge and the header-bottom grip, docked and detached; check the hover highlight, cursor, double-click reset and arrow keys.
- Dock/undock keeps zoom, scroll, hidden rows, row height, label width.
- Reopen a saved project: zoom/rows/label width come back.
- Labels at the widest and narrowest width (text truncation was not examined).

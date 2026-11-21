# FIX-LAY-pip-review (0900b21a)

Agent: claude-opus
Result: partial (follow-up `planning/queue/0900b21aa-FIX-LAY-pip-review-b.md`)

Journey status: no journey stage changed; no product code changed.

## Why partial
The LAY-pip code is only on lane-b (`git log develop..lane-b` = `b5aea4847 ... LAY-pip: PiP S/M/L placements + split templates + Inspector (cursor)`). On develop, `src/renderer/src/components/PipTemplatesFields.tsx` does not exist (Glob: no files found). Lane A never merges lane-b, so the Inspector PiP section and the Place optgroups cannot be shot from this tree. Checkpoints 1-3 and the registry fix wait for the lane B integration.

## Checkpoints
| # | Item | Result |
|---|---|---|
| 1 | Inspector PiP shot | not possible on develop (code absent) -> 0900b21aa cp1 |
| 2 | Layers Place optgroups shot | not possible on develop -> 0900b21aa cp2 |
| 3 | All-theme shots | not possible on develop -> 0900b21aa cp3 |
| 4 | Registry check | done (by code reading of b5aea4847): **gap found**. Fix -> 0900b21aa cp4 |
| 5 | Preview-toolbar clipping pre-existing? | done: **pre-existing**, not LAY-pip |

### Checkpoint 4: registry
- Inspector "Add Top left / Top right / Bottom left / Bottom right" (`PipTemplatesFields.tsx`) call `addPipPanel(sceneId, corner, size, true)` from `store/pipTemplates.ts` directly; splits call `applyPipSplit` directly.
- Layers Place (`LayersPanel.tsx` `LayerInspector`) calls the layer `set(pl.box(...), 'Layer: <placement label>')`: undo label `Layer: <label lowercased>`. This moves an existing overlay layer; it does not add a panel, so it is a different operation, not a duplicate.
- The preview toolbar "Add panel"/"Draw panel" are pre-existing and unchanged by LAY-pip.
- `src/shared/commands.ts`: Grep for `pip|Picture-in-picture` (case-insensitive) = no matches. So Ctrl K does not find "Picture-in-picture". The Inspector undo label is set in `addPipPanel` (lane-b code, not readable on develop beyond the diff); it will be recorded in 0900b21aa.
- Codex decision: add one registry command for the Inspector add-corner action; Layers Place stays a placement action.

### Checkpoint 5: preview toolbar clipping
`git show b5aea4847` changes only: docs/help/video (page + image), LayersPanel.tsx (Place select optgroups), PanelVisibility.tsx (mounts `<PipTemplatesFields>` in the Inspector), PipTemplatesFields.tsx (new), store/fxPresetBrowser.ts, store/pipTemplates.ts, shared/montage/layers.ts, test/layers.test.ts. No preview-toolbar component is touched, so the cut-off right edge at 1366x768 (last button half visible plus a horizontal scroll bar in `lay-pip-1366x768.png`) is pre-existing layout. Not fixed (out of scope).

## Tests
None run: no code changed in this session.

## Commits
See CODEX-LOG line. Files: this report, CODEX-TASK.md Status, queue/0900b21aa-FIX-LAY-pip-review-b.md, queue/0900b21b-UIREVIEW-LAY-pip.md.

## Follow-ups
- `0900b21aa-FIX-LAY-pip-review-b` (waits for LAY-pip on develop): shots cp1-3, registry command + Ctrl K, help line.
- `0900b21b-UIREVIEW-LAY-pip` (final review, loop cap).

## Deviations
- Dirty tracked files on entry (shots, journey results, FLAKY/HEALTH, CODEX-TASK.md) were not mine and are not committed.

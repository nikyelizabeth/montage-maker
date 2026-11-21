# FIX-LAY-pip-review-b

## Journey status

Verified adding a bordered small PiP panel in Advanced → Selection and moving an existing overlay with Layers → Place on a temporary Demo Video project. The Ctrl+K path was exercised on a local candidate build and is queued separately for registry validation.

Agent: codex
Result: partial

## Checkpoints and evidence

- CP1 and CP3: reviewed the focused Inspector capture in Mirage, Studio, Hardware, Light, Gray, Pink and High contrast at 1366×768. The app shows the selected size, four corner controls and both splits. The harness JSON records the native S/M/L options. Evidence: `planning/app/shots/lay-pip-inspector-1366x768.png` and `lay-pip-inspector-<theme>-1366x768.png`.
- CP2: reviewed `planning/app/shots/lay-pip-place-1366x768.png`. The JSON lists Basic (7 options) and Picture-in-picture (S/M/L) (12 options). Applying Top left (S) yielded `Undo Layer: top left (s) (Ctrl+Z)`.
- CP4: held from the commit. The candidate built and ran through the real Command Search. The harness logged `PASS lay-pip`, with panel count 2 → 3 and `Undo Add PiP panel (BR M) (Ctrl+Z)`. The Ctrl+K screenshot shows the candidate, and the original registry sources were restored after saving the patch.
- CP5: copied the validated Inspector screenshot with `npm run help:shot` and updated the help page image. The Ctrl+K directions ship with the command.

| Element | Video board | Captured app |
| --- | --- | --- |
| Inspector | Generic clip controls and smart assists | Advanced Selection shows PiP controls. The board has no PiP section. |
| Preview and timeline | Story fixture with captions, filmstrips and mixer | Synthetic Demo Video fixture. Resized the timeline using its keyboard splitter so the PiP controls fit together. |
| Shell | Board layout with studio switch and search | The current shell includes the required menu row. The existing toolbar clipping is outside this fix round. |

## Verification

- `npm run typecheck` returned exit 0 after `tsc --noEmit`.
- `npm run build` returned exit 0 and printed `✓ built in 2.74s` for the renderer.
- `test/layers.test.ts` reported `ℹ tests 13`, `ℹ pass 13`, `ℹ fail 0`.
- Candidate command in Tools passed the automation gate with `ℹ tests 24`, `ℹ pass 24`, `ℹ fail 0`. The initial Edit-category candidate failed the exposed-commands snapshot. Tools keeps the action inside the app.
- The full candidate run reported `ℹ tests 6488`, `ℹ pass 6473`, `ℹ fail 4`, `ℹ skipped 11`. Three failures still require authorized file changes. They reported `video.addPipCorner missing from the command map`, `command id set changed`, and `new commands: run npm run ui:inventory and commit the fixture`. The fourth was the automation failure resolved in the targeted rerun.
- With the candidate removed, `npm test` exited 0 with `ℹ tests 6488`, `ℹ pass 6477`, `ℹ fail 0`, and `ℹ skipped 11`. The final app harness printed `PASS lay-pip` using a temporary profile with tooltips disabled for the focus captures.

## Commits

- `c8698a544` records the harness and Inspector/Layers evidence.
- The closing documentation commit carries the help screenshot, this report, and the queued registry patch.

## Follow-up

`planning/queue/0900b21aaa-FIX-LAY-pip-command.md` owns the required command map and both registry fixtures. It carries the verified source candidate via `planning/roadmap/tasks/FIX-LAY-pip-command.patch`. The dependency is present in develop at `a4b372166`. The worktree had 679 pre-existing dirty entries recorded in the entry Git status snapshot. The active task and log were already dirty and their unrelated content was excluded from the commit.

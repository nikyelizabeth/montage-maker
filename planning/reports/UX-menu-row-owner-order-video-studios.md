# UX-menu-row-owner-order-video-studios
Agent: Claude
Result: done

## What
`src/shared/menuModel.ts`: the top-level Trim, Timeline, Clip and Playback menus are now submenus of Edit (item order kept, same registry commands). Top row is File Edit View Media AI Tools Window Help.

## Decisions
- Trim and Playback also moved (the owner row has neither; the task named only Timeline/Clip).
- A command appears at most once per menu (existing test), so duplicate rows are not repeated inside Edit: `timeline.duplicate`/`timeline.delete` stay in Edit's own group; `view.expandSections`/`collapseSections` stay in View; `timeline.split` is only in Edit > Clip. Nothing is unreachable (also Ctrl K and shortcuts unchanged).
- Inventory fixture/report have no menu paths and the command set is unchanged, so no edit was needed (inventory tests pass).

## Tests
- `npm run typecheck`: clean.
- commands, menuItems, nativeMenu, uiReachability, studioNav tests: 44 pass, 0 fail (new test: top-level labels + every old command still in Edit).
- `npm test`: tests 2997, pass 2996, fail 0, skipped 1. `npm run build`: ok.
- Harness `ux-one-page-selector-shots.mjs`: 124/124 passed. Read planning/app/shots/ops-musicvideo-mirage-1366x768.png: menu row is File Edit View Media AI Tools Window Help.

## Not done
- qa:ui baselines that contain the menu row were not refreshed (pr matrix is ~14 min and was not run). Baselines for studio pages will differ in the menu row only; refresh with a stated cause in a QA/baseline task.
Agent: Claude

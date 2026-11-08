Task: T29-4-tsm-build-step-4 (plan task A4) · Result: done

Changes:
- `src/shared/popover.ts` (new): pure `placePopover(anchor, pop, viewport)`: below by default, flips above only if it does not fit below and there is more room above, clamps into the window, returns `maxHeight`.
- `src/shared/timelineLayout.ts`: `clipJumpTime(clipStart, videoDuration, fps)` (frame grid, clamped).
- `src/renderer/src/components/usePopoverPlace.ts` (new): fixed-position hook, re-places on open and window resize.
- `TimelineView.tsx`: "Select matching" list and Rows popover use the hook; `onDoubleClick` on the scroller selects the clip and seeks to its start (ignored on label column, collapsed scenes, empty space).
- `ContextMenu.tsx`: placement goes through `placePopover` (also re-places on resize); `TitlePrompt` shares it.
- `test/popover.test.ts` (new, 7 tests).
- Docs: HANDOFF (Completed), CHECKLIST, plan "Changes during build".

Commits: 169c21c TSM: plan task 4: popover placement and double-click jump

Checks: `npm run typecheck` clean. `test/popover.test.ts` 7/7, `test/timelineLayout.test.ts` 7/7. Full `npm test` and build not run (not a stage-end task; A5 is).

Agent findings: none consulted.

Deviations / open questions:
- The plan's A4 asked for the other toolbar popovers to be audited: only "Select matching" and the Rows popover exist in `TimelineView` (found by grep on `tl-menu`/`tl-rows-pop`/`ContextMenu`); popovers in other components were not audited.
- No new `seek` command was added: the existing `seek` and selection paths are reused, so the detached window should work, but that is unverified.
- The A1 measurements are still outstanding (A5).

In-app checks: none (not a stage-end task; deferred to A5).

Manual checks needed (or A5): Select matching opens downward and flips up near the bottom edge, docked and detached, at DPR 1.5/2; Rows popover stays inside a short window and scrolls; double-click on a clip moves the playhead and preview to its start and highlights it, docked and detached; right-click menus near the window edges.

Task: T31-stage-c-recheck · Result: done (one question for the owner, see Deviations)

Changes:
- `src/renderer/src/store/uiSync.ts`: real bug. Stop (or any seek right after another state change) in a pop-out left its playhead where it was: the editor's 100 ms clock throttle swallowed the last update while paused. A pending clock is now flushed on the next tick.
- `src/renderer/src/components/TimelineView.tsx`, `src/shared/timelineView.ts`: row labels read "Panel N" (plus " - name") whenever the label column has room, "PN" only when it does not. Default label column 46 -> 76 px (saved views keep their own width).
- `src/renderer/src/components/PreviewPanels.tsx`: the Preview panel card used "Panel N" and ignored the panel name; now `panelLabel`.
- `test/timelineView.test.ts`: the label-width test pinned the old default; updated, plus a check that the default fits "Panel 3".
- `docs/HANDOFF.md`: Verification log entry, one Unresolved issue (audio policy).

Commits: 7ca546e TSM: stage C in-app recheck

Checks: `npm run typecheck` clean (after the last edit). Full `npm test`: 846 tests, 845 pass, 1 fail (the label-width test above, caused by the new default); fixed, `timelineView.test.ts` 10/10; the full suite was not rerun after that test-only fix. `npm run build` ok (after all source edits).

Agent findings: none consulted.

Deviations / open questions:
- Audio policy: sound is silent at every rate except 1 (monitor gain 0 at 0.25, 0.5, 1.5, 2, 4; 1 at 1). The plan (`tsm-plan.md` line 78) says 0.5x-2x stay audible; its listed alternative is "mute whenever not 1x", which is what the code does. Not changed (a pitch-preserved path is bigger). Owner decision needed. Recorded in HANDOFF "Unresolved issues".
- Docked Timeline at default height shows only the top rows (the panel rows scroll); I did not change it. For the checks I grew the Timeline with the splitter keys.
- The first-run setup shows two dialogs (setup, then "What should we call you?"); both were dismissed before every check.
- `cdp.mjs` targets the first page, which is the pop-out once one is open; the editor is reached with `eval-target.mjs '$index.html'`. Notes only, nothing in the app.

In-app checks (all on a fresh isolated data folder; screenshots looked at by eye):
- Remove panel with confirmation dialog, then undo (3 -> 2 -> 3): pass. `planning/app/shots/t31-2-structure.png`
- Move up / Move down and undo: pass (same check).
- Rename shows in the Timeline ("Panel 2 - Left"), the Panels strip and the Preview card ("Panel 1 - Hero"): pass. `t31-2-structure.png`, `t31-17-docked-names.png` (the docked row reads "P1 - Hero" because the full label does not fit the 76 px column, as intended)
- 64-panel cap: Add disabled with "A layout can have at most 64 panels.": pass. `t31-4-cap.png`
- Add / Move / Remove refused with Automatic layout, reason in the menu title: pass. `t31-5-refused.png`
- Timeline labels "Panel 1/2/3" docked and detached: pass. `t31-3-resize.png`, `t31-13-popout-wide.png`
- Detached Timeline transport: Faster, Slower, Reset, Play, Stop, rate change mid-play all reached the editor; both windows showed the same rate and play state, positions within the read delay; Stop returns both to 0 after the fix (it did not before): pass.
- About 420 px wide window (pop-out resized to 404 px): bar switches to the speed select, all six controls visible, select and Play/Pause work, editor followed (0.25x): pass. `t31-14-popout-narrow.png`
- Rate change during playback and across a clip boundary (2x -> 0.5x at 3.9 s, then 4x), run into the montage end (stops at 8.00 s, rate kept, replay restarts from 0): pass.
- Audio gain by rate (engine state): see the open question above; 1x audible, every other rate muted.

Manual checks needed:
- The sound itself (that 1x is audible, others silent) and the decision on 0.5x-2x.
- Export after remove / move versus preview (not checked here).

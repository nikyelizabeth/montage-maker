# FIX-DAW-E5a-review: plugin editor UI fixes (M1-M3, L1-L5)

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-DAW-E5a-review.md

Journey: Music Studio, hosted plugin editor: open, toggle dock/show, dock list, Mix view, close, quit/restore, lock. It works at 1366x768, 1440x900 and 1366x768 @150 %. No crash, no data loss, and no stage regressed.

- M1: new editors open on the app window's display, at the window + 80,80. Further new ones cascade +32,+32 inside the workArea. A saved place wins. (`firstEditorPlacement`, injected `anchor`.)
- M2: the Editor button is a real toggle: pressed while shown, a click docks it; a click while docked or closed shows it. The title and aria-label follow the action.
- M3: in Mix view the Plugin editors list sits under full-width strips, as one row.
- L2 tooltips, L3 "Play the song, then try again.", L4 Ctrl K with no target shows a notice, L5 an 8 px gap token in both layouts. L1 is only partly fixed: the section has its own border and does not shrink, but the mixer scroller still clips its last row at 1366. That needs a styles.css change; noted for polish.

Evidence: pluginEditors + pluginEditorStore `27/27`; typecheck ok; full `npm test` `tests 4034, pass 4031, fail 0, skipped 3`; build ok; MAP regenerated. `hw.ps1 check uireview-daw-e5a.mjs` gave `63/66 as expected` (the 3 NOTEs are the same as in the review: slot already running). `daw-e5a-plugin-editor.mjs` gave `28/28 passed`. Help page and 3 images updated.

Commits: 5e9586b (cp1), e231b3f6 (cp2-cp4), final cp5 commit. Re-review 3550a1b is already queued.

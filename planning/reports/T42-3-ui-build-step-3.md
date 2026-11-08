Task: T42-3-ui-build-step-3 (plan task 3 = P3, Stage P end) · Result: done

Changes:
- `src/renderer/src/components/DetachedRail.tsx`: new `banner` prop (whole-page one-line banner).
- `src/renderer/src/App.tsx`: Browser and Jobs detached now show the banner; old `Detached` import replaced.
- `src/renderer/src/styles.css`: `.detached-rail.banner`.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-03-ui-plan-build-notes.md`: Completed, Verification log, notes.
- `planning/app/checks/t42-3-run.mjs` (gitignored): the in-app check.

Commits: 8fb1071 UI: plan task 3: Jobs/Browser banner, stage P verification

Checks: `npm run typecheck` clean. Full `npm test`: 1405 tests, 1404 pass, 0 fail, 1 skipped. `npm run build` ok.

Agent findings: none consulted (the plan gives qa-engineer/senior-engineer to the last task, S2).

Deviations / open questions:
- The Library view has no detach path in App.tsx, so no Library page banner exists.
- Preview pop-out/rail still deferred (see build notes P2).
- Mixer detach not verified: the check found no "Show Mixer in its own window" button in the Advanced view (the Mixer is toggled from the header), so that line of the check only recorded that.
- Zoom/playhead/selection survival was not checked by the script.

In-app checks (15/15 pass, `node planning/app/checks/t42-3-run.mjs`):
- Library, Properties, Timeline each detached: 24 px rail/strip, Preview grows; docking restores all four rectangles exactly.
- Two detached and all three detached: 3 rails, no overflow.
- 5 Timeline undock/resize/dock cycles: canvases 2 -> 2, net window listeners 0 -> 0.
- Properties scroll offset 120 restored after dock.
- Jobs detached: one 24 px banner.
- Screenshots `planning/app/shots/t42-3-*.png`; looked at by eye: all-detached, timeline-detached, jobs-banner. The vertical rail label looked slightly split ("win dow") in the all-detached shot; cosmetic and unconfirmed.

Manual checks needed:
- Mixer pop-out/dock, and zoom/playhead/selection kept across detach/dock.
- Multi-monitor behaviour (not tested).
- Check the vertical rail label rendering at 24 px by eye.

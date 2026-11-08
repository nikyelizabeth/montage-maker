Task: T29-17-tsm-build-step-17 (plan C7, Stage C verification) · Result: done (in-app checks partial)

Changes:
- `src/shared/montage/panelStructure.ts`: holder-registry id `timelineView.hiddenRows` renamed `viewState.hiddenRows` (a guard test in `timelineView.test.ts` forbids that identifier outside view code; id unused elsewhere).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: C7 entries, deferred risks.

Commits: 7dfed12 TSM: plan task 17: Stage C verification (C7)

Checks: `npm test` first run: 1 failure (the guard test above); after the fix all pass. `npm run typecheck` clean. `npm run build` clean.

Agent findings (qa-engineer): no blockers. Deferred (in HANDOFF): selected panel not remapped after remove/move; `hiddenRows` remap is outside the undo step; dead locked-scene check in `removeRefusal`/`moveRefusal`; confirm `transport.test.ts` covers `Clock.atBoundary` at rate != 1; `panel.move` risk `safe` vs spec.

Deviations / open questions: the harness started with a path ignored under `-Fresh`, so no project with media was available; checks ran on an empty project with the first-run setup dialog open.

In-app checks:
- Add panel then undo (1->2->1), Faster/Slower/Reset rates 1.5/0.5/1, Stop to 0: pass. `planning/app/shots/t29-17-panels-transport.png`.
- Three panels: Timeline "Panels (3)" with transport bar: pass, seen by eye. `planning/app/shots/t29-17-three-panels.png`.

Manual checks needed: remove panel with confirmation and undo; Move up/down and undo; rename; 64-cap message; remove refused with automatic layout; detached Timeline and narrow layout; rate change mid-play and at clip end, audio muting; export after remove/move vs preview.

Task: T42-1-ui-build-step-1 (plan task 1 = P1) · Result: done

Changes:
- `src/shared/advancedLayout.ts` (new): pure `layoutTracks` + `trackStyle`; 24 px rails/strips, saved sizes never written back.
- `src/renderer/src/components/AdvancedView.tsx`: grid now from `layoutTracks`; detached Library/Properties/Timeline = rail with a dock button (minimal, full DetachedRail is P2); old inline shrink code removed.
- `test/advancedLayout.test.ts` (new, 10 tests incl. a sum/minimum sweep over all hidden/away combinations).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-03-ui-plan-build-notes.md` (new, "changes during build").
- `planning/app/checks/t42-1-run.mjs` (gitignored in-app check).

Commits: 9ba2df5 UI: plan task 1: advancedLayout track sizes and rails for detached regions

Checks: `npm run typecheck` clean. `advancedLayout.test.ts` + `workspace.test.ts`: 20/20. `npm run build` ok (needed for the in-app check). Full `npm test` not run (not a stage-end task).

Deviations / open questions:
- Plan 15 item 4 says surplus width with the centre away goes "to the bottom row"; width can't go there. The surplus stays with the empty centre placeholder (a strip); the bottom grows only when all of row 1 is away. Recorded in the build notes; revisit in P2 when the Preview can be detached.
- Short row 1 (< 120 px): side rails become 160 px horizontal strips.
- Hidden regions are now 24 px (were 30).

In-app checks (fresh instance, Advanced view; results in `planning/app/shots/t42-1-results.json`):
- Timeline detached → 24 px strip, regions above grow by the freed height: PASS (`planning/app/shots/t42-1-timeline-detached.png`)
- Timeline docked back → all region rectangles identical to before: PASS
- Library detached → 24 px rail, Preview grows: PASS (`planning/app/shots/t42-1-library-detached.png`, looked at by eye: rail with rotated "Library (window)" label, no gap)
- Library docked back → identical to before: PASS

Manual checks needed: multi-monitor behaviour, Properties detach, repeated undock/dock cycles (listener/canvas counts, P3), look of the interim dock button.

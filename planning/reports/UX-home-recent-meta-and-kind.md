# UX-home-recent-meta-and-kind
Agent: claude
Result: done

## What / why
Home recent cards now show "<Kind> · <time ago>" under the title and a badge per studio (Music pink `--accent-2`, Combined purple `--accent`, Video blue `--track-5`).
- New `src/shared/recentMeta.ts` (pure): `normalizeRecentMeta`, `touchRecentMeta`, `recentKind` (missing = video), `agoLabel`, `recentMetaLine`.
- `UiPrefs.recentMeta?` (types.ts) is a map file -> {kind, at}, kept next to `recent`; normalised in `main/settings.ts`. Project file format unchanged; old settings load as Video.
- `App.tsx addRecent` (runs on save and open) records the window's current workspace mode and Date.now().
- `HubView` renders the meta line and badge; CSS `.hub-recent-meta` (Inter 400, 11 px, muted).
- `scripts/fixture-demo.mjs` writes mixed kinds and ages into the demo recents.

## Decision
Kind = the studio the window was in at last save/open (the app's `ui.workspaceMode`); not re-derived from project content.

## Commits
86ef2910 (CP1-2), final commit with fixture, shot, report (CP3).

## Tests
- typecheck ok.
- test/recentMeta.test.ts: 4/4 pass.
- npm test: tests 2843, pass 2842, fail 0.
- npm run build ok.
- Harness: planning/app/checks/ux-home-fidelity-shot.mjs all PASS; shot planning/app/shots/fixtures/home-fidelity-mirage.png shows Music/Combined/Video badges and meta lines; side-by-side planning/reports/fidelity/home.png recomposed vs HomeV2.

## Follow-ups
None for this task. SIGNOFF.md left to the manager.

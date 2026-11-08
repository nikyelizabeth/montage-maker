Task: SH1-home-project-types · Result: partial

(Copy of planning/REPORT.md, written 2026-11-04.)

## Audit
- The app always holds an in-memory project, so Library, Convert, Browser, Jobs and Settings already worked with no project. The only "HomePage" was the profile chooser. Schema is v4, and optional fields are added without a version bump. No Media Player workspace or `musicStudio` flag existed.

## Changes
- New: `shared/projectKind.ts`, `shared/startup.ts`, `components/HubView.tsx`, `test/startup.test.ts`.
- Edited: `migrate.ts`, `types.ts`, `main/settings.ts`, `App.tsx`, `Header.tsx`, `headerLayout.ts`, `commands.ts`, `menuModel.ts`, `menuItems.ts`, `PreferencesDialog.tsx`, `styles.css`, command-map doc.
- `kinds` is absent for video, so old files are unchanged on load and save. Per-profile `ui.launch` is home / restore (default) / workspace. A `home` view is reached from File > Home or at launch. Music tiles exist only behind the `musicStudio` flag, which is off and has no registered commands.

## Commits
5ab5665 UI 1.6.2: SH1-home-project-types Home / Project Hub, project kinds, startup preference

## Checks
- Typecheck clean. startup.test.ts 10/10. Full npm test 1549 tests, 1548 pass, 0 fail. Build ok.

## Deviations / open questions
- No Media Player or Documents tile yet (nothing exists to open).
- Restore with no autosave now shows Home. An empty untitled project is "no project" (no Continue).
- Fixtures v1–v4 are built in the test.
- Recents match File > Open recent. Protected projects are not filtered out of the names.
- Screenshots were only possible at the helper's 5120x1440 window, not at 1280x720 / 1920x1080 / DPR 1.5.

## In-app checks (sh1-run.mjs, all PASS)
First-launch Home, Library with no project, File > Home, New Video without restart, no Continue for an empty project, open file goes straight to the project, Continue and Recent on Home. Shots: `planning/app/shots/162-SH1-*.png`.

## Manual checks needed
- Preferences "When the app opens" under Home and under a preferred workspace, then restart.
- Home at 1280x720 and 1920x1080 in light and dark themes.
- Protected project in Recent.

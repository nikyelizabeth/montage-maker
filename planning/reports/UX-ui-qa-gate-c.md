# UX-ui-qa-gate-c report
Agent: Claude
Result: partial (follow-up: planning/queue/3435h5c-UX-ui-qa-gate-d.md)

## Done
- CP1 surfaces: harness now drives Home (`file.home`), Montage, Music and Combined (flag `MM_FLAG_MUSIC_STUDIO=1`; Studio switch and Workspace tabs also work when collapsed into menus), Command Search (the real shortcut is Ctrl+Shift+P; Ctrl K is the blade key, so the old driver could never open it), Preferences, Profile, Media Player. Login, Live, Capture, Image, Documents: no command/window/flag exists in this build (checked src/shared/commands.ts, testHooks.ts), reported "untested: not present in this build" (medium).
- Real a11y finding fixed: Preferences "then" selects had only a title (axe label-title-only, serious); added aria-label (`src/renderer/src/components/PreferencesDialog.tsx`). No feature changed.
- Baselines refreshed after the visit-order change; pr matrix `harness: 721 results, 0 fail, 7 untested` (7 = 5 not present + pop-out round trip + undo/redo drivers).
- CP5: `clickCountStage` in scripts/qa-ui/run.mjs (fails high under 25% fewer clicks; untested when results missing). `npm run qa:ui -- --static` showed pass 4 (incl. this stage). Test `test/ui/qaUi.test.ts`: 6/6 pass. Pre-existing edits in planning/app/checks/ux-click-count.mjs were inspected (valid: default Effects tab, results-file override) and left uncommitted for the owner/runner.
- CP6: nightly command documented in docs/QA-UI.md (no scheduler exists; harness NIGHTLY matrix already 8 themes x 3 sizes x 2 scales).
- Typecheck clean.

## Not done
- CP4 flake: after freezing animations an identical rerun still had 7 medium diffs (0.29-0.38%); recorded in docs/FLAKY.md. Medium does not block release.
- CP2 drivers, CP3 taskbar/uiScale checks, CP7 full `npm test` + `npm run build` (full `npm run build` ran once earlier, ok): moved to UX-ui-qa-gate-d.

## Deviations
- Did not run full `npm test`: task not finished.

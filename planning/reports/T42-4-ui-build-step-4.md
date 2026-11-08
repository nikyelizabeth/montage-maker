Task: T42-4-ui-build-step-4 (plan task 4 = H1) · Result: done

Changes:
- `src/shared/theme.ts` (new): `THEME` colour constants, `THEME_CSS_VAR`, `WINDOW_BACKGROUND`.
- `src/shared/accelerator.ts` (new): parse / match / format / Electron string / id for accelerators.
- `src/main/index.ts`, `monitorWindows.ts`, `workspaceWindows.ts`, `pickerPage.ts`: window backgrounds and picker CSS use the constants (no visible change).
- `test/theme.test.ts`, `test/accelerator.test.ts` (new).
- `docs/spec/2026-11-03-ui-plan-build-notes.md`: H1 section (header measurement, shortcut inventory, the literals deliberately left alone). `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md`.

Commits: a2c9752 UI: plan task 4: theme constants, accelerator parser, header and shortcut measurements

Checks: `npm run typecheck` clean. `test/accelerator.test.ts` + `test/theme.test.ts`: 9/9 pass. `npm run build` ok (for the measurement). Full `npm test` not run (H1 is not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Plan said "colour constants replacing the literals": only the `#0f1115` window backgrounds and the picker page CSS were chrome; `#1a1d24` (thumbnail flatten) and `#14171d` (background-task page) are content, left as is.
- `planning/app/checks/t42-4-header.mjs` is gitignored (planning/), so not in the commit.
- Cut/Copy/Paste: no clip clipboard handler exists, so H2a should omit them (noted in build notes).

In-app checks:
- Header height: PASS (measurement). `.topbar` 49.19 px, single row, at inner width 1904 and 1264; shots `planning/app/shots/t42-4-header-1280.png` (looked at by eye: one row, "..." overflow) and `t42-4-header-1920.png` (taken, NOT looked at). Widths set via `window.resizeTo`; zoom 100 % only.

Manual checks needed: none (no visible change).

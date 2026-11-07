## STATE (updated 2026-11-07 by Claude)
Last commit: cp1 a11y fixes (see git log)
Done: cp1 (pr matrix harness: 435 results, 0 fail, 45 untested; baselines refreshed)
Next action: cp2 reach untested surfaces in planning/app/checks/qa-ui-harness.mjs (Home, Music/Combined with musicStudio flag, Ctrl K, Settings, Login, Live, Capture, Image, Documents, Player)
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty: CODEX-LOG.md, ux-click-count.mjs, queue deletion, Testing/)

# Task

Status: ready
Model: sonnet
Id: UX-ui-qa-gate-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-ui-qa-gate
Owns: scripts/qa-ui, test/ui, planning/app/checks/qa-ui-harness.mjs, src/renderer/src (accessibility fixes only, listed below), planning/reports
Must-not-touch: native/ audio callback code, export pipeline behaviour, any feature removal or hiding

## Goal
UX-ui-qa-gate delivered `npm run qa:ui` (static lint/ratchet/reachability stages, PNG-diff visual stage, axe, viewport/toolbar/keyboard layout checks, severity-gated report planning/reports/qa-ui-<version>.md). Its first real run found genuine blockers and left drivers unwritten. Close them so qa:ui can pass for 1.6.8.

## Checkpoints
1. Fix the critical/high axe findings from the first run (see planning/reports/qa-ui-<version>.md, "Failures and untested"): `aria-required-attr` on `.tl-grip-y`; `image-alt` on library `.thumb > img` (decorative `alt=""` or the item name); `aria-required-children` + `nested-interactive` on `.browser-tabs`/`.browser-tab`; `label-content-name-mismatch` on the Studio switch and `.estimate-btn`; `color-contrast` on `.primary` buttons and `button[title="Show every item in the project"]` in Mirage and Light (adjust tokens in src/shared/designTokens.ts, never raw colours). Done when `npm run qa:ui` shows 0 failing a11y checks for the pr matrix.
2. Reach the surfaces reported untested: Home (no nav button while a project is open: add a driver step through the command `workspace.home` or close the project), Music and Combined studios (start the harness with the `musicStudio` flag on, as the UX-studio-organization-pass checks do), Ctrl K dialog (verify the selector fires; the key is dispatched on document.body), Settings, Login/profile chooser, Live, Capture, Image, Documents, Player. A surface whose feature flag is genuinely off stays "untested" with that reason in the report.
3. Write the drivers for: pop-out + dock + restore round trip (open a pop-out from the Preview panel, dock it back, assert the project JSON and layout are unchanged) and undo/redo consistency on the shared actions (Ctrl Z / Ctrl Shift Z through the real shortcut path for: add title, add transition, clip volume; project JSON after undo equals the JSON before, redo equals after).
4. Taskbar rule: add a check that restores the window to a work area smaller than the display (MM test hook or `setBounds` in a dev-only check) and asserts menus, popovers and toasts stay inside it; also run the layout checks at uiScale 150 (Settings > Accessibility) at 1366x768.
5. Flake pass: run the pr matrix twice back to back; any visual check whose diff changes between identical runs is masked (hide clocks, counters, caret) or its threshold justified in the report. Record flaky results in docs/FLAKY.md.
6. Add the 12-job click-count evidence (manager 2026-11-07 08:10) as a qa:ui stage: read the stored results of planning/app/checks/ux-click-count.mjs and fail high when the reduction is below 25%. The last measured value is 31.3% (32 -> 22 clicks, commit 7854eb89).
7. Add the nightly matrix (8 themes x 3 sizes x 2 scales) to the nightly runner if one exists; otherwise document the command in docs/ and the report.
8. Report planning/reports/UX-ui-qa-gate-b.md; Status: done.

## Manager decisions (already made)
- Baselines live in test/ui/baselines (PNG, tolerance 8/255 per channel, 0.2% medium / 2% high). A missing baseline is a medium failure, never a pass.
- A surface that cannot be reached is "untested" (medium); high-severity untested (harness not run, `--static`) blocks a release.
- Scale = Electron device scale factor (MM_TEST_DPR); uiScale 150 is covered by checkpoint 4.
- Accessibility fixes must not remove, hide or re-order any feature; keep shortcuts and the feature inventory complete.

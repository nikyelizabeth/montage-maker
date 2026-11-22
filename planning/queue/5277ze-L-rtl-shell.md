# Task

Status: queued
Model: haiku
Id: L-rtl-shell
Release: 1.8.11b
Lane: A
Size: small
Owns: src/renderer/src/ shared shell/components/tokens; current i18n catalogues; test/ direction/focus fixtures; docs/help/general/interface-direction.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; direction/focus tests; real RTL/pseudo-locale harness screenshots
Depends: i18n foundation (src/shared/i18n.ts); L-version-ui
Output: commit SHA(s) + planning/reports/L-rtl-shell.md

## Goal
UX-11 shell mirroring through ONE i18n direction source: logical CSS, navigation/directional icons, menus/Inspector/docking/dialogs. Never mirror content by UI locale; no copied component family; no purchased translations. The single left-hand page selector and the menu row stay (CURRENT-RULES).

## Numbered checkpoints
1. Audit (shared).
2. Shell. Done when: Arabic/Hebrew plus long pseudo-locale fit narrow/maximized and 100/150/200 % DPI, detached windows, tooltips and focus/keyboard; all themes checked; a locale switch leaves source/project/export hashes unchanged; time stays left-to-right per docs/spec/ux-guidelines.md.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). UI task: follow with a UIREVIEW (fidelity gate applies).

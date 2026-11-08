## STATE (updated 2026-11-08 by claude)
Last commit: see git log (CP1+CP2 evidence commit)
Done: CP1 (check + 9 shots), CP2 (9 side-by-sides in planning/reports/fidelity/dialogs-*)
Next action: CP3 compare dialogs-*.png and tune dialog block of ui.css (board footer button order/labels differ by design: app Save/Don't save/Cancel), then CP4 qa:ui dialog pages + full npm test + build.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: FIX-shared-dialog-fidelity-evidence2
Release: 1.6.8
Lane: A
Size: small
Depends: FIX-shared-dialog-fidelity-evidence (CP3 committed a1f39f17)
Owns: planning/reports, planning/designs (fidelity side-by-sides), planning/app/shots, planning/app/checks (new dialog check), qa-ui baselines, docs/design-system
Must-not-touch: focus/Escape/Enter/Tab behaviour in Dialog.tsx, danger-dialog non-dismissible rule, src/main, runner scripts, planning/SIGNOFF files

# Goal
Finish the visual evidence for the shared Dialog (icon badge, close x, accent line, footer strip). UnsavedDialog (Discard) now passes `icon="warn"`.

## Checkpoints
1. New check `planning/app/checks/ux-dialog-fidelity-shots.mjs` (model on ux-dialogs-shots.mjs + lib/fresh.mjs). Reach the dialogs: Discard = UnsavedDialog (make the project dirty, e.g. makeProject + open, then change something through the UI, then Project > New project or Ctrl+N); New project with protection = ProjectProtection 'protect' dialog (settings.protectNewProjects); Export failed = find where a failed export is shown as a Dialog (JobsPanel shows an inline ErrorNotice, not a Dialog; if no Dialog exists, record that and compare the nearest real one, e.g. ConfirmDialog/About). Themes: mirage, light, and high contrast (Accessibility settings checkbox, or `document.documentElement.dataset.contrast='high'` for a quick shot). Done when 3 dialogs x 3 themes PNGs exist in planning/app/shots.
2. Compose with `npm run fidelity:compose -- planning/designs/concept/DialogsV1.png <shot> planning/reports/fidelity/dialogs-<name>-<theme>.png`; `git add -f`. Done when committed.
3. Tune only the dialog block of ui.css for mismatches D1-D4 (REVIEW-1.6.8b CP3), record any left. Done when closed or recorded.
4. `npm run qa:ui` dialog pages (foreground, with timeout), refresh intended baselines; then full `npm test` and `npm run build` once. Done when 0 visual fails.

## Manager decisions already made
- Danger dialogs stay non-dismissible with no close x.
- Close x last in DOM order on purpose.
- Export-failed icon/details wiring is only done if a real Dialog shows export errors; no new dialog is invented.

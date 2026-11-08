# Task

Status: queued
Model: sonnet
Id: FIX-shared-dialog-fidelity-evidence
Release: 1.6.8
Lane: A
Size: small
Depends: FIX-shared-dialog-fidelity (CP1-3 committed)
Owns: planning/reports, planning/designs (fidelity side-by-sides), planning/app/shots, qa-ui baselines, docs/design-system, docs/help (dialog screenshots only)
Must-not-touch: focus/Escape/Enter/Tab behaviour in Dialog.tsx, danger-dialog non-dismissible rule, src/main, runner scripts, planning/SIGNOFF files

# Goal
The shared Dialog now has icon badge, header close button (last in DOM order, positioned top-right by CSS so initial focus and Tab walk are unchanged), 2px accent top line, tinted footer strip and a details slot. Remaining: visual evidence and baselines.

## Checkpoints
1. Capture app shots of the Discard, Export-failed and New-project dialogs (mirage, light, high contrast) with the harness (`planning/hw.ps1 check ...`); compose with `npm run fidelity:compose -- planning/designs/concept/DialogsV1.png <shot> planning/reports/fidelity/dialogs.png`. Done when the side-by-sides exist and are committed with `git add -f`.
2. Tune dialog CSS (dialog block of ui.css only) where the side-by-side differs: title/icon sizes, footer padding, x position. Done when each listed mismatch D1-D4 of REVIEW-1.6.8b CP3 is closed or recorded.
3. Pass `icon`/`details` from Export-failed (error + Details/copy error/open log) and Discard (warn) callers if the board shows them. Done when typecheck and the dialog tests pass.
4. `npm run qa:ui` for dialog pages, refresh intended baselines. Done when 0 visual fails.

## Manager decisions already made
- Danger dialogs stay non-dismissible and show no close x (deviation from the board, safer).
- The close x is last in DOM order on purpose (existing a11y tests expect the first tabbable to be the first body control).

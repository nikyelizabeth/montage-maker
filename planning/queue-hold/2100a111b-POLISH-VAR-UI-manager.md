# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-VAR-UI-manager
Release: 1.8.4
Lane: A
Size: small
Depends: FIX-VAR-UI-manager-review
Owns: src/renderer/src/components/Variations*.tsx (+ VariationsDialog.css); planning/app/checks/var-ui-manager.mjs, planning/app/checks/var-ui-conflict.mjs; planning/app/shots/var-*; planning/reports/POLISH-VAR-UI-manager.md
Must-not-touch: src/shared/variations/* (read only); docs/help (lane B); preview fit code (L6 is a separate preview issue); stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/variationsUi.test.ts; AGENT-PROMPT step 8 set; harness via planning/hw.ps1

# Goal
Low-severity polish left after the one fix round for VAR-UI-manager (review-loop cap: held polish, no new UIREVIEW).

## Checkpoints
1. Keyboard/focus walk in the manager: Tab order (rows → Name → actions → conflict buttons → New variation/Close), Esc closes, focus returns to the switcher or the studio-bar conflict button. Done when a harness step asserts each of these.
2. Shots at 125 % and 150 % scale and at 1440x900 (var-manager, var-conflict, var-bar). Done when the switcher, the conflict button and the inspector quick row fit without clipping (asserted).
3. Record (do not fix here) L6: the preview frame and selection outline are offset after a skin swap at "Fit 10%" in gray/hc. Done when there is a one-line row for the preview owner in the report.

Commit rule: one validated commit per checkpoint, subject ends with `(<Agent>)`; git add -f for planning/app and planning/reports.

## Manager decisions
- Already decided in FIX-VAR-UI-manager-review: the honest frame label stays until VAR-export-recipes applies the canvas through the resolver; no second preview path.
- The inspector keeps the state badge in the section header and the Length + Set + Reset to master quick row first.

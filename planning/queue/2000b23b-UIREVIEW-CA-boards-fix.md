# Task

Status: queued
Id: UIREVIEW-CA-boards-fix
Release: 1.8.3
Lane: B
Model: opus
Agents: claude-opus
Size: small
Depends: FIX-CA-boards-review
Owns: planning/reports/UIREVIEW-CA-boards-fix.md
Must-not-touch: product code, queue files, stable checkout/data

## Goal
Independent re-review (template planning/templates/UIREVIEW-TEMPLATE.md) of the FIX round in planning/reports/FIX-CA-boards-review.md against planning/reports/UIREVIEW-CA-boards.md (M1-M3). One fix round only (review-loop cap): remaining differences go to queue-hold.

Read the new shots in planning/app/shots/: ca-boards-{empty,link-undo,protected,strip,linked,mirage,light,hc,brainstorm}.png. Confirm: link status follows undo (M1); empty + protected states shown (M2); tree/name row read "Storyboard" and `documents.newStoryboard` is in Ctrl K (M3). The refuse/error shot is MISSING by design (see the FIX report: no UI path produces a refusal; covered by test/boardStoryboardOps.test.ts): judge that reasoning. Also note the low-contrast selected tree row / tab chip seen in ca-boards-protected.png.

## Manager decisions
- Refuse-path shot dropped (not reachable from the UI); unit tests cover refusals.
- Lows L10-L13 not done; optional polish.

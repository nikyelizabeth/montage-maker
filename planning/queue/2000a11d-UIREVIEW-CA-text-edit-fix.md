# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-CA-text-edit-fix
Release: 1.8.3
Lane: A
Size: small
Depends: FIX-CA-text-edit-review
Owns: planning/reports
Must-not-touch: native/, src/

## Goal
Independent re-review of "Edit by transcript" after FIX-CA-text-edit-review, per planning/templates/UIREVIEW-TEMPLATE.md. Compare against `planning/reports/UIREVIEW-CA-text-edit.md` (H1, M1-M5) and the fix report.

## Checkpoints
1. Read every new shot (Mirage/Light/Gray/HC at 1280x800, Quick vs Advanced, selection, filler list) and the help page; check keyboard walk (Tab, arrows, Shift+arrows, Delete) and that arrows no longer reach global shortcuts.
2. Write planning/reports/UIREVIEW-CA-text-edit-fix.md: verdict + difference table (each original finding: fixed / still open).
3. Review-loop cap: no further fix round. Anything still open goes to planning/queue-hold/ as one file; set Status: done.

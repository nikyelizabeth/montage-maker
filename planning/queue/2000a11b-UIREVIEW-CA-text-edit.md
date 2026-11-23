# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-CA-text-edit
Release: 1.8.3
Lane: A
Size: small
Depends: CA-text-edit
Owns: planning/reports
Must-not-touch: native/, src/

## Goal
Independent UI review of "Edit by transcript" (Titles & text, Advanced) per planning/templates/UIREVIEW-TEMPLATE.md. Shots: planning/app/shots/ca-text-edit-panel.png, ca-text-edit-cut.png. Report: planning/reports/CA-text-edit.md (read its Not done list).

## Checkpoints
1. Read the shots; check usability, all themes, <=1280x800, Quick/Standard/Pro (panel shows in Advanced only), keyboard walk (arrows, Shift+arrows, Delete).
2. Write planning/reports/UIREVIEW-CA-text-edit.md with a difference table and verdict.
3. High/medium differences: ONE fix task 2000a11c plus a re-review; the rest goes to queue-hold.

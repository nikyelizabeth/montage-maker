# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E4a
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E4a-plugin-state-host-and-slot-ui (3540a)
Owns: planning/reports/UIREVIEW-DAW-E4a.md, planning/app/shots/uireview-daw-e4a-*.png
Must-not-touch: src/, native/ (review only; fixes go into ONE fix task)
Tests: none beyond the harness shots

## Goal
Independent UI review of the plugin slot states added by 3540a (missing plugin, corrupt slot, saved settings from another version + "Apply saved settings", "settings could not be restored", Relink dialog, Discard old settings, preset save/load), following planning/templates/UIREVIEW-TEMPLATE.md: board PNGs (planning/designs/concept/, the mixer/insert boards named in INDEX.md) vs real app shots in EVERY theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), difference table, usability check (discoverable, Ctrl K commands, consistent with the built-in insert slot), verdict.

## Checkpoints
1. Shots: slot states above in all themes at 1366x768 and 1920x1080. Done when: PNGs exist in planning/app/shots/.
2. Report with the difference table and verdict. On high/medium differences queue ONE fix task 3540a1a (Opus) plus nothing else (review-loop cap). Done when: report + log line + Status done.

## Manager decisions
- Review-loop cap applies (manager 2026-11-10 04:20).

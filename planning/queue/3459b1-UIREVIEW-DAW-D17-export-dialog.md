# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D17-export-dialog
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-D17c
Owns: planning/reports/
Must-not-touch: src/, native audio callback code, stable data

## Goal
Independent UI review of the Mix-as dialog (RenderMixDialog: Format list, MP3 quality, Title tag, new Files/Stems selector) from planning/templates/UIREVIEW-TEMPLATE.md. Read the ExportV2 board (Stems tab) PNG and the D17c app shots at 1366x768 and 1440x900 in mirage and light; write the difference table, check usability (discoverability, wording, field order, focus, keyboard), verdict; queue ONE fix task `3459b1a` plus a new review only on high/medium differences.

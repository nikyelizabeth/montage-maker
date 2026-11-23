# Task

Status: queued
Id: FIX-ui-owner-pass-shell-shots
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-ui-owner-pass-shell
Owns: harness check + shots under planning/app/shots/owner-pass-shell-*; small CSS fixes found by the shots
Must-not-touch: native/; project format; stable data

## Why
FIX-ui-owner-pass-shell changed Home (coverage chip, week chip, Storage text, folder hint, Continue fallback), Library Finished exports count, Jobs header wrap + disabled tooltips, Export Advanced format rows. No shots were taken.

## Checkpoints
1. One harness check (hw.ps1 check) for Home, Library, Jobs, Export > Advanced at Mirage + Light, 2560x1440 and 1366x768; Read each shot; done when the four screens match the owner list in planning/CODEX-TASK.md history (neutral coverage chip, no lone "0 B", Jobs header in two rows below 1600 px, no covering tooltip on format rows).
2. Fix any CSS defect the shots show (check tokens used in `.hub-health-badge.tone-info`: --bg-2, --panel, --border, --muted exist in every theme).
3. Optional: poster frame for the Continue card when no saved cover exists.

## Manager decisions
Neutral info tone for coverage gaps; Finished exports = export|convert|split only.

## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) UIREVIEW-AU-mix-tools: verdict FAIL
Done: 1, 2, 3
Next action: none; FIX-AU-mix-tools-review queued (2200a12d)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-AU-mix-tools
Release: 1.8.5
Lane: A
Size: small
Depends: AU-mix-tools
Owns: planning/reports/UIREVIEW-AU-mix-tools.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT; template planning/templates/UIREVIEW-TEMPLATE.md). You did NOT build this screen; review it strictly and independently.
Screen: Mixer â€º Tools â€º Mix assistant (src/renderer/src/components/music/MixAssistant.tsx, mounted in MasteringPanel.tsx after Reference match). No board exists for it: judge against the neighbouring Reference match box (same look), docs/spec/ux-guidelines.md and all themes.
Evidence: planning/app/shots/mix-tools-preview-1280x800.png and mix-tools-applied-1280x800.png (check planning/app/checks/mix-tools-ui.mjs; re-run via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mix-tools-ui.mjs`, set MX_SIZE for 1366x768 and 1920x1080; shoot Mirage, Light and High contrast).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls, wrong priority tier, unclear labels, registry/Ctrl K access (`music.mixAssistant`, category AI, held from automation), next step obvious, small-window use, keyboard/focus.
Known facts the reviewer should judge honestly: the panel works from in-memory level analysis only; there is no production decoder feeding it yet, so a normal project shows "analyse the clips first". Masking cuts need band analysis.

## Checkpoints
1. Read every shot yourself. 2. Write planning/reports/UIREVIEW-AU-mix-tools.md (verdict, difference table, UX table). 3. If high/medium findings: ONE fix task `2200a12d-FIX-AU-mix-tools-review.md` plus a following review; else Status: done. Never change product code. Commit the report with git add -f.

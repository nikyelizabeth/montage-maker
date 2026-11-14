# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui
Release: 1.6.11
Lane: A
Size: small
Depends: ST6c-timecode-sync-app-wiring-and-ui
Owns: planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings > Audio > Sync (timecode source, LTC reader/leader, chase settings, status line, Test loopback).
Target: planning/designs/concept/SettingsV2.png (settings layout). Evidence: the shots listed in planning/reports/ST6c-timecode-sync-app-wiring-and-ui.md (every theme: mirage, studio, hardware, light, gray, pink, hc; 1366x768 + 1440x900). Take missing shots with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons; priority tier (sync is Rare: settings + Ctrl K); unclear labels (e.g. "varispeed" must say video player only; the audio engine has no varispeed); Ctrl K access for the two commands; honest UI (no control that does nothing); one Sync section only (MIDI clock/MTC + LTC, not two); 1366x768 usability; keyboard/focus; all themes readable.

## Checkpoints
1. Read the board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, help text behind "?", tokens, all-themes gate).
2. Write planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md: verdict PASS or FAIL, table element | board | app | difference | severity, MISSING items with reasons, and a usability table.
3. Any high/medium: write ONE fix task `planning/queue/3587cb1a-FIX-ST6c-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from the parent, Depends: UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui) with each difference, done-when (re-shoot + Read both images + compare) and the line that review `3587cb1b-UIREVIEW-ST6c-fix` follows it. Review-loop cap: one review + one fix round. Then Status: done.
4. PASS: Status: done. The manager writes SIGNOFF.
Never change product code in this task. Commit the report (git add -f).

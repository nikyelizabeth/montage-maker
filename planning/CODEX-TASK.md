## STATE (updated 2026-11-10T12:00 by claude-opus)
Last commit: ab13e153 (parent fix); this review's commit = report + fix task
Done: 1, 2, 3 (verdict FAIL: 2 medium evidence gaps, 4 low; fix task 3462ic11a queued)
Next action: none: task done; 3462ic11a then review 3462ic11b.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-music-video-device-disconnect-notice
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-music-video-device-disconnect-notice
Owns: planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music Video studio while the audio device is disconnected (new standard audio status notice) and after reconnect (notice gone).
Target: no board shows this state; judge against the Music studio's existing status line (same text, same component/tokens) and planning/designs/concept boards for the Music Video studio layout (nothing else may move).
Evidence: the shots listed in planning/reports/FIX-music-video-device-disconnect-notice.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite` (QUIET mode: create planning/QUIET, wait for planning/LANE-B-IDLE; afterwards the manager moves QUIET).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): is the notice visible without covering the timeline/preview; same wording as the Music studio; readable in all themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast); no explanation paragraph; clears on reconnect; 1366x768 fit.

## Checkpoints
1. Read every app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, all-themes gate, help text out of the way).
2. Write planning/reports/UIREVIEW-FIX-music-video-device-disconnect-notice.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high/medium/low).
3. If any high or medium difference: write ONE fix task `planning/queue/3462ic11a-FIX-UIREVIEW-music-video-device-disconnect-notice.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent fix task, Depends: this Id) listing every difference, done-when (re-shoot + Read images + compare), and a line that a new review `3462ic11b-UIREVIEW-...` follows it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

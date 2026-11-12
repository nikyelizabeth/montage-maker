## STATE (updated 2026-11-11T20:00 by claude-opus)
Last commit: (this commit) UIREVIEW report + fix task 3514gb1a
Done: cp1, cp2, cp3 (FAIL: 1 medium, 6 low; fix task queued), cp4 n/a
Next action: none; runner promotes 3514gb1a-FIX-UIREVIEW-FEATURE-timeline-interchange.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FEATURE-timeline-interchange
Release: 1.6.11
Lane: A
Size: small
Depends: FEATURE-timeline-interchange-roundtrip-and-shots
Owns: planning/reports/UIREVIEW-FEATURE-timeline-interchange.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Surfaces: File â€º Export â€º Timeline for other editorsâ€¦ (result dialog), File â€º Export â€º Send timeline toâ€¦ (SendTimelineDialog: list of editors / none found / result dialog).
Targets: no mockup board exists for these dialogs; judge them against docs/spec/ux-guidelines.md and the shared Dialog/ListRow components (same look as the Export MIDI result dialog).
Evidence: the shots listed in planning/reports/FEATURE-timeline-interchange-roundtrip-and-shots.md. If a needed shot is missing, take it with planning/app/checks/timeline-interchange.mjs via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08): duplicate controls; unclear labels; actions missing from the registry / Ctrl K; next step not obvious (does the user know to choose File â€º Import â€º Timeline in the editor?); small-window usability; keyboard/focus; every theme readable. Honest UI: no control that does nothing.
## Checkpoints
1. Read every app shot yourself, and the help page docs/help/video/timeline-for-other-editors.md.
2. Write planning/reports/UIREVIEW-FEATURE-timeline-interchange.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity.
3. If any high or medium difference: write ONE fix task `planning/queue/3514gb1a-FIX-UIREVIEW-FEATURE-timeline-interchange.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3514gb, Depends: UIREVIEW-FEATURE-timeline-interchange) listing every difference with the done-when (re-shoot + Read the images + compare). Review-loop cap: no second review round. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

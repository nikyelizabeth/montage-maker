## STATE (updated 2026-11-11 by claude-opus)
Last commit: see CODEX-LOG (UIREVIEW-DAW-ASIO2b-settings-audio report commit)
Done: 1, 2, 3 (verdict FAIL, 4 medium + 9 low; fix task queue/3513b1a written)
Next action: none in this task; runner promotes 3513b1a-FIX-DAW-ASIO2b-settings-audio-review.md
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/ files from runner/manager left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-ASIO2b-settings-audio
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-ASIO2b-real-driver-roundtrip-channels-shots
Owns: planning/reports/UIREVIEW-DAW-ASIO2b-settings-audio.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings â€º Audio (Audio Device Setup) after DAW-ASIO2/2b: Driver list (ASIO "not available in this build" in the default build), the ASIO fallback notice with "Use WASAPI", "Driver settingsâ€¦", "Dropouts per minute", channel names and the round-trip row.
Targets: no mockup board exists for this screen; judge against docs/spec/ux-guidelines.md, the shared components (docs/design-system/) and the rest of Settings.
Evidence: the shots listed in planning/reports/DAW-ASIO2b-real-driver-roundtrip-channels-shots.md (every theme, 1366x768 and 1440x900). If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike buttons with different behaviour; wrong priority tier (Driver settings and Measure round trip are Secondary); unclear labels; long explanation text in the working UI (owner 2026-11-08 02:29: help behind "?"/tooltips/help pages); every theme readable (all-themes gate); keyboard/focus; 1366x768 usability.
## Checkpoints
1. Read EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, honest UI: no control that does nothing, tokens/typography, all-themes gate).
2. Write planning/reports/UIREVIEW-DAW-ASIO2b-settings-audio.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high/medium/low).
3. If any high or medium difference: write ONE fix task `planning/queue/3513b1a-FIX-DAW-ASIO2b-settings-audio-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3513b, Depends: UIREVIEW-DAW-ASIO2b-settings-audio) listing every difference with the done-when (re-shoot + Read + compare). Review-loop cap: at most one fix round (CURRENT-RULES 2026-11-10 04:20). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

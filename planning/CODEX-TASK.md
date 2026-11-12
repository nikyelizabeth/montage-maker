## STATE (updated 2026-11-12 by claude-opus)
Last commit: d38737e0 (before this review commit)
Done: 1, 2, 3 (FAIL: 4 medium, 5 low; fix task 3560c1a queued)
Next action: none; task done. Manager writes SIGNOFF after 3560c1a.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E6-3
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E6-3
Owns: planning/reports/UIREVIEW-DAW-E6-3.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio Mix view and docked mixer strips with the DAW-E6-3 latency / CPU / underrun readouts, master "PDC total", plugin slot details, recording-latency toast.
Targets: planning/designs/concept/MixerV2.png (Mix view) and MainV3.png (docked mixer).
Evidence: the shots listed in planning/reports/DAW-E6-3.md (planning/app/shots/daw-e6-*.png, all 7 themes, 1366x768). If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; wrong priority tier (latency/CPU are secondary readouts, must not crowd faders/names); unclear labels/units (ms + samples, % of budget); explanation paragraphs in the working UI (owner rule: behind "?" only); small-window (1366x768) usability; keyboard/focus; every theme readable (all-themes gate); no protected names when locked; screen reader labels for the readouts (zero critical a11y violations).
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-E6-3.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3560c1a-FIX-DAW-E6-3-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3560c, Depends: UIREVIEW-DAW-E6-3) listing every difference with the region to match and the done-when (re-shoot + Read both images + compare); review-loop cap: no second review round (lows and leftovers go to queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

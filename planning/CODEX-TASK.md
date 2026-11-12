## STATE (updated 2026-11-11 by claude-opus)
Last commit: 292a7385 DAW-MC2b cp3-cp5 (review commit follows)
Done: cp1 (7 shots + help read), cp2 (report PASS), cp4 (Status done)
Next action: none — manager writes SIGNOFF
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-MC2b
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-MC2b
Owns: planning/reports/UIREVIEW-DAW-MC2b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this control; review it strictly and independently. Screen: Settings > Audio (Audio device setup or the EP-4 Performance panel) with the new "Processing threads" setting (Auto / 1..N) from DAW-MC2b.
Targets: the existing Audio device setup look (no new board; it must look like the neighbouring audio settings) and docs/spec/ux-guidelines.md.
Evidence: the shots listed in planning/reports/DAW-MC2b.md (every theme, 1366x768). If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): label clarity ("Processing threads", Auto recommended, applies at the next device open), priority tier (Advanced: not a primary control), Ctrl K reachability, keyboard/focus, every theme readable, no long hint text in the working UI (help behind "?"/help page), honest UI (the value really reaches the service: `getEngineState.workers`).
## Checkpoints
1. Read every app shot yourself (Read the images) and the help page; check the standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-MC2b.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high / medium / low), plus the usability table.
3. If any high or medium difference: write ONE fix task `planning/queue/3516b1a-FIX-DAW-MC2b-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3516b, Depends: UIREVIEW-DAW-MC2b) listing every difference with its done-when (re-shoot + Read the images + compare), and a line that a new review `3516b1b-UIREVIEW-...` follows it (review-loop cap: at most one fix round). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

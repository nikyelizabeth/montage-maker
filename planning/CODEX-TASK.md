## STATE (updated 2026-11-19 by claude-opus)
Last commit: 2cea91532 (before this task's commit)
Done: 1, 2, 3 (FAIL: 1 medium + lows; fix task 0200z1m1a queued)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-REVIEW-1.6.16-ml
Release: 1.6.16
Lane: A
Size: small
Depends: FIX-REVIEW-1.6.16-ml
Owns: planning/reports/UIREVIEW-FIX-REVIEW-1.6.16-ml.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Review cap: this is the ONE review round for FIX-REVIEW-1.6.16-ml (CURRENT-RULES review-loop cap).
Changed UI:
1. Export window > Advanced > Review copy > Watermark: Image row (file name, **Chooseâ€¦**, **Clear**; no typed path field), Position/Size/Opacity; the watermark image in the Preview at the chosen position.
2. Music analysis panel: Halve / Double / Set tempo disabled with a reason tooltip after hand-edited beats; **Analyse** enabled for an analysis made by an older version.
Targets: no new board; judge against the existing Export window and Music analysis panel look (docs/spec/ux-guidelines.md, shared components) and the help pages docs/help/video/review-copy-burn-in.md and docs/help/music/detect-tempo-key-chords.md.
Evidence: planning/app/shots/fix1616-wm-picker-mirage-1366x768.png, fix1616-wm-preview-mirage-1366x768.png (check planning/app/checks/fix1616-watermark-preview.mjs). For item 2 take shots with planning/app/checks/claude-music-analysis-panel.mjs (or a small new check) via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script> 1366x768`; Mirage, Light, High contrast.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips; disabled controls without a reason; keyboard/focus; 1366x768 usability; honest UI (no control that does nothing).

## Checkpoints
1. Read every app shot yourself (Read the images). Done when each shot is listed in the report with what it shows.
2. Write planning/reports/UIREVIEW-FIX-REVIEW-1.6.16-ml.md: verdict PASS or FAIL, then a table element | expected | app | difference | severity (high/medium/low), and a second table for UX findings. Done when the report is committed (git add -f).
3. If any high or medium difference: write ONE fix task `planning/queue/0200z1m1a-FIX-REVIEW-1.6.16-ml-uireview.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/ExportSetup.tsx (burn-in section only), src/renderer/src/components/music/MusicAnalysisPanel.tsx, docs/help, planning/reports/; Depends: UIREVIEW-FIX-REVIEW-1.6.16-ml) listing every difference and its done-when (re-shoot + Read the image). No further review after it (cap). Then Status: done.
4. If PASS: Status: done. The manager writes the SIGNOFF line.
Never change product code in this task.

## Manager decisions (already made by FIX-REVIEW-1.6.16-ml)
- The watermark path is chosen only by the main-process dialog (pictures only, never protected); the window never types a path.
- Tempo controls are refused with a reason after hand-edited beats rather than silently dropping the edits.
- Burn-in is visible in 1.6.16 (H1 fixed); not hidden behind a flag.

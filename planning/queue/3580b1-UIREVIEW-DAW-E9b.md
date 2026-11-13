# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E9b
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E9b
Owns: planning/reports/UIREVIEW-DAW-E9b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio, Clip tab of the lower panel, "Stretch & pitch" group with the new warp-marker controls (Add marker, one row per marker: "Marker N · source X s", "Plays at (s)" field, Remove) and the Edit › Music clip › "Stretch and pitch…" command (Ctrl K focuses the Stretch field).
Target: no board exists for these controls. Judge against the neighbouring Clip fields, planning/designs/concept/MainV3.png (lower panel style), docs/spec/ux-guidelines.md and the previous reviews planning/reports/UIREVIEW-DAW-E9.md / UIREVIEW-DAW-E9-fix.md (their accepted fixes must not regress: input, Apply and summary visible together at 1366x768; heading "Stretch & pitch"; "Remove stretch" label).
Evidence: planning/app/shots/daw-e9-stretch*.png (7 themes at 1366x768, focus, 1440x900) and docs/help/music/images/clip-stretch.png, clip-stretch-warp.png; the check output in planning/reports/DAW-E9b.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` after `npm run build`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier (Add marker on the main row vs in the marker area); unclear labels/tooltips ("Plays at (s)", "source X s"); command registry/menu/Ctrl K access; next step obvious (Apply after editing a marker); clutter at 1366x768; keyboard/focus; every theme readable (all-themes gate). Accessibility: zero critical a11y violations (labels on the marker fields).

## Checkpoints
1. Read EVERY app shot listed above yourself (Read the images) and the two help images; check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, help text out of the way, tokens/shared components).
2. Write planning/reports/UIREVIEW-DAW-E9b.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high / medium / low), and the UX table.
3. If any high or medium difference: write ONE fix task `planning/queue/3580b1a-FIX-DAW-E9b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/ClipStretchControls.tsx, planning/app/checks/daw-e9-stretch.mjs, docs/help/music/time-stretch.md, docs/help/music/images/, Depends: UIREVIEW-DAW-E9b) listing every difference, the done-when (re-shoot + Read the images + compare), and a line that a review `3580b1b-UIREVIEW-DAW-E9b-fix.md` follows it (review-loop cap: at most one fix round; further polish goes to queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from DAW-E9b, do not reopen)
- Warp markers only on a whole stretched clip (trimmed/split part: Add marker disabled with the reason in its tooltip); markers keep their base sample and get a target time in the stretched clip; total length still follows Stretch.
- Status lines (summary/problem) sit directly under the main row and the marker rows below them, so input, Apply and summary stay visible together at 1366x768 (check asserts it).
- Signalsmith Stretch measured and not adopted (docs/spec/time-stretch-comparison.md); not a UI item.

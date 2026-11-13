# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E9b-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E9b-review
Owns: planning/reports/UIREVIEW-DAW-E9b-fix.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screen: Music Studio, Clip tab, "Stretch & pitch" group with warp-marker rows.
Previous review: planning/reports/UIREVIEW-DAW-E9b.md (3 medium, 4 low). Fix report: planning/reports/FIX-DAW-E9b-review.md.
Evidence: planning/app/shots/daw-e9-stretch-edited-1366x768.png, daw-e9-stretch-mirage-1440x900.png, daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e9-stretch-focus-mirage-1366x768.png; help page docs/help/music/time-stretch.md + images/clip-stretch.png, clip-stretch-warp.png. If a shot is missing, re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (after `npm run build`).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): alignment of the marker row with the main row; look-alike buttons; unique accessible names; small-window (1366x768) usability after Add marker; number format consistency; wording matches the help page; all 7 themes readable; keyboard/focus.

## Checkpoints
1. Read EVERY listed shot and both help images yourself. Done when: each is listed in the report as read.
2. Write planning/reports/UIREVIEW-DAW-E9b-fix.md: verdict PASS or FAIL, table element | previous review | now | difference | severity, covering the 7 items of UIREVIEW-DAW-E9b plus the must-not-regress items (heading "Stretch & pitch", "Remove stretch", input + Apply + summary visible at 1366x768, focus ring). Done when: every row has a severity or "fixed".
3. Review-loop cap (manager 2026-11-10 04:20): this is the LAST review round. Do NOT queue a fix task in planning/queue; any remaining difference goes as one file in planning/queue-hold/ (visual polish v5) and is named in the report. Set Status: done, commit the report (git add -f), CODEX-REPORT + CODEX-LOG line.

## Manager decisions (do not reopen)
- Warp markers only on a whole stretched clip; markers keep their base sample; total length follows Stretch.
- Status lines stay directly under the main row; marker rows below them; Add marker stays on the main row.
- Builder decisions in the fix (accepted unless they cause a real usability problem): marker text is the field's visible label (no differing aria-label, WCAG 2.5.3 label-in-name); times shown with at most 3 decimals, trailing zeros trimmed (fixed 3 decimals clipped in the narrow field); the theme shots scroll the heading to the top on purpose, so the marker field may be cut there â€” the Add-marker flow itself is judged on the edited shot and the check's `afterAdd.inside`.

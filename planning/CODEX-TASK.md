## STATE (updated 2026-11-12T20:05 by claude-opus)
Last commit: a7fc9580 1.6.11 review: UIREVIEW-DAW-E10-fix waiting (Claude)
Done: none
Next action: second waiting session; run 35851a-FIX-DAW-E10-review first (still queued, no report/commit), then do checkpoints 1-3.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E10-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E10-review
Owns: planning/reports/UIREVIEW-DAW-E10-fix.md, planning/reports/fidelity (review images only), planning/queue-hold (one polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer, LAST round under the review-loop cap (template planning/templates/UIREVIEW-TEMPLATE.md). Independently verify planning/reports/FIX-DAW-E10-review.md against planning/reports/UIREVIEW-DAW-E10.md (M1â€“M3, L1â€“L7): comp region keyboard focus, Vocal recording template names, Ctrl K "Pitch correctionâ€¦", used-take marking, limit note, Retune speed label, region row alignment, help image, takes notice.
Evidence: the fixer's shots; take what is missing with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` in all 7 themes (mirage, studio, hardware, light, gray, pink, high contrast) at 1366x768 and 1440x900.
Must-not-regress: E9/E9b Stretch & pitch group (labels, warp marker row, Apply/Remove stretch), Takes panel Use/Clear comp/Crossfade, unique accessible names, 7-theme readability.

## Checkpoints
1. Read every app shot yourself and the applicable rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-DAW-E10-fix.md: verdict PASS/FAIL, difference table (element | expectation | app | difference | severity) and UX table.
3. No new fix task in planning/queue (cap reached): any remaining finding goes to ONE file `planning/queue-hold/35851c-FIX-DAW-E10-polish.md` with full headers. Commit the report (git add -f). Set Status: done.

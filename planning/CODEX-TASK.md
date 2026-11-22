## STATE (updated 2026-11-21 by claude-opus)
Last commit: see git log (UIREVIEW-R12b-snapshots-fix)
Done: 1, 2
Next action: none (task done; 1366 harness item parked in queue-hold/3712f1c)
Failing: mixer-snapshots.mjs 1366x768: TypeError reading scrollHeight at line 274 (per-theme C2 loop), 2/2 runs
Files in progress (uncommitted): none

Status: done
Output: see git log (UIREVIEW-R12b-snapshots-fix)
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-snapshots-fix
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-R12b-snapshots-review
Owns: planning/reports/UIREVIEW-R12b-snapshots-fix.md, planning/app/shots/*snapshots*
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Patent: none known
Tests: planning/app/checks/mixer-snapshots.mjs (1366x768 + 1440x900)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of FIX-R12b-snapshots-review against the difference
table in planning/reports/UIREVIEW-R12b-snapshots.md (panel height vs room/top bar/status bar, row wrapping with scrollbar,
S2 header overlap, "Mix" label). No board: reference docs/spec/ux-guidelines.md and the Views / mixer â‹¯ menus.

## Checkpoints
1. Run the check at both sizes (passAll expected), Read the many-* shots (light/hc 1366, mirage 1440) and the tab shot.
   Done when the difference table (element | expectation | app | fixed / reason) is in the report.
2. Verdict PASS/FAIL. Review-loop cap reached: do NOT queue another fix task; any remaining high/medium goes to
   planning/queue-hold as a visual-polish item named in the report. Set Status: done. Never change product code.

## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) UIREVIEW-R14-cut-beat-K7-ui: FAIL 2 medium
Done: 1, 2, 3, 4
Next action: none (fix task planning/queue/0200a5b1a-FIX-R14-cut-beat-K7-ui-review.md queued)
Failing: none (harness 7/7 PASS)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R14-cut-beat-K7-ui
Release: 1.6.16
Lane: A
Size: small
Depends: R14-cut-beat-K7-ui
Overlap-ok: yes (manager 22:45)
Owns: planning/reports/UIREVIEW-R14-cut-beat-K7-ui.md, planning/reports/fidelity (review images only), planning/app/checks/r14-cut-beat-k7-ui.mjs (extra review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable checkout/data

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently (template planning/templates/UIREVIEW-TEMPLATE.md). Screen: the "Cut to beat" button in the Music Video assists bar and its dialog (Snap to, Move, At most, Scenes, Cancel, Cut to beat), the Edit > Trim entry and Ctrl K row, the note after applying, disabled state without a tempo map.
Target: no board. Judge against docs/spec/ux-guidelines.md, neighbouring dialogs, the "help text stays out of the way" rule, the crowded assists bar at 1366x768 (buttons overlap at 100%: judge whether the added button makes it worse), patent checklist E (snap of cuts the user already has, no scoring/selection).
Evidence: planning/app/shots/r14-cut-beat-k7-ui-popover-mirage-1366x768.png, docs/help/music-video/images/cut-to-beat-dialog.png, report planning/reports/R14-cut-beat-K7-ui.md; re-run `planning/app/checks/r14-cut-beat-k7-ui.mjs` (after `npm run build`) for other themes/scales. All-themes gate applies.

## Checkpoints
1. Read EVERY app shot yourself; check the standing rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-R14-cut-beat-K7-ui.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity) and UX table (discoverability, label clarity, priority tier, focus order, one undo, every theme readable).
3. If any high or medium finding: ONE fix task `planning/queue/0200a5b1a-FIX-R14-cut-beat-K7-ui-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Depends: UIREVIEW-R14-cut-beat-K7-ui); per the review-loop cap no second UIREVIEW follows. Then Status: done.
4. If PASS: Status: done. Never change product code in this task. Commit the report (git add -f).

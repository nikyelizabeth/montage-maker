## STATE (updated 2026-11-22T20:45 by claude-opus)
Last commit: 07436d8a8 (this task's commit follows: report + queue-hold leftovers)
Done: 1, 2, 3 (low leftovers only, queue-hold 2100a141c), 4 (verdict PASS)
Next action: none; manager writes the BRANCH-UI SIGNOFF line
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-BRANCH-UI-fix
Release: 1.8.4
Lane: A
Size: small
Depends: FIX-BRANCH-UI-review
Owns: planning/reports/UIREVIEW-BRANCH-UI-fix.md, planning/app/shots/branch-* (new review shots only), planning/queue-hold (leftover items only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/queue (no further fix task: review-loop cap)

# Goal
UI re-review (owner 2026-11-08 17:30 PT; review-loop cap: this is the LAST round). You did NOT build this screen; review it strictly and independently. Board-less screen: judge against docs/spec/ux-guidelines.md, the Variations dialog and the owner UX philosophy addendum (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md).
Check every finding of planning/reports/UIREVIEW-BRANCH-UI.md (D1-D9, U1-U5) against the fix report planning/reports/FIX-BRANCH-UI-review.md.
Evidence: planning/app/shots/branch-{create,switcher,compare,merge,manager,history,delete,file-menu}-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (56 shots) and planning/app/shots/branch-ui-1366x768.json; help page docs/help/video/branches.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/branch-ui.mjs 1366x768 <themes>` (needs `npm run build` first) rather than failing.

## Checkpoints
1. Read the shots yourself (at least every view in mirage + light + hc, and merge/manager in all 7 themes) and the help page. Done when: the report lists every image read.
2. Write planning/reports/UIREVIEW-BRANCH-UI-fix.md: verdict PASS or FAIL, a table finding id | expected | app now | resolved yes/no | severity, plus a usability table (duplicate controls, look-alike buttons, priority tiers, labels, keyboard/focus, 1366x768). Done when: every D/U id has a row.
3. Any remaining high/medium difference: NO new fix task (cap). Write it as one file in planning/queue-hold/ (visual polish v5) with the item list, and say so in the report. Then set Status: done.
4. PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made)
- No side-by-side A/B playback (no contract); Compare is a change list plus "Show this branch".
- No production edit hook for harness use; the harness drives the typed ops registry (window.__mmOps) to make branches differ.
- Conflict choice uses the shared RadioGroup; branch picker uses the shared RadioGroup (radio semantics instead of aria-pressed), laid out in a row.
- The per-conflict sentence reuses the Variations CONFLICT_TEXT wording ("Changed in the master and in this variation"), accepted by the first review as shared wording; if you judge it misleading for branches, record it as low (queue-hold), not as a fix task.
- `planning/queue-hold/2100b21b-UIREVIEW-BRANCH-UI-fix-waiting.md` is superseded by this file (manager deletes it).

## STATE (updated 2026-11-12 by claude-opus)
Last commit: a0f65165 (this task's commit follows: UIREVIEW-DAW-E5a-fix report + shots)
Done: 1, 2, 3
Next action: none, task done (verdict PASS; polish in queue-hold/3550a1c); manager writes SIGNOFF.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E5a-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E5a-review
Owns: planning/reports/UIREVIEW-DAW-E5a-fix.md, planning/app/shots/uireview-daw-e5a-*, planning/queue-hold (one polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, stable install and its data

## Goal
Independent re-review of the FIX-DAW-E5a-review round (template planning/templates/UIREVIEW-TEMPLATE.md). Screens: plugin slot row Editor button (toggle), "Plugin editors" list in the Arrange dock and in Mix view, native editor first placement. You did NOT build this fix. Review it strictly.
Evidence: re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs` (all 7 themes, 1366x768, 1440x900, 1366x768 @150 %). Do not change the script.

## Checkpoints
1. Read planning/reports/UIREVIEW-DAW-E5a.md (Table 1: M1-M3, L1-L6) and planning/reports/FIX-DAW-E5a-review.md. Read the app shots yourself, in every theme at least once, plus each size.
2. Write planning/reports/UIREVIEW-DAW-E5a-fix.md: verdict PASS or FAIL. Table 1 = each first-review finding | app now | fixed / not fixed. Table 2 = new differences + UX check (duplicates, look-alikes, tiers, labels/tooltips, Ctrl K, 1366 usability, keyboard/focus, themes, standing owner rules).
3. **Review-loop cap:** this re-review may NOT queue another fix task. Put leftover differences (any severity) in ONE file `planning/queue-hold/3550a1c-POLISH-DAW-E5a-editor-ui.md` (Status: queued, Model: opus, with done-when per item). Then set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report and the shots (git add -f).

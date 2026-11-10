# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UIREVIEW-UX-speed-budgets-b
Owns: planning/reports/UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b.md, planning/reports/fidelity/ux-speed/, planning/queue (one fix task and its review only)
Must-not-touch: src/, native/, scripts/, test/, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: independent image inspection; existing harness only for missing evidence

## Goal
Independent UI review (you did not build it) of the fix in 3462ic121a for planning/reports/UIREVIEW-UX-speed-budgets-b.md. Read that review, planning/reports/FIX-UIREVIEW-UX-speed-budgets-b.md, planning/templates/UIREVIEW-TEMPLATE.md, the Home target in planning/designs/concept/INDEX.md (HomeV7.png, HomeCompact.png) and every planning/app/shots/ux-skeleton-* image.

## Platform fit
Reuses: shared Skeleton, Reduce motion attributes, Home cards.
Registers: none.
Specialised: none.
Tests: transient-to-loaded state, Reduce motion (Windows on + app On; Windows reduce + app Off), every theme, 1366x768, keyboard/focus.
New shared pattern?: no.

## Checkpoints
1. Read every board and app image yourself. Check the ui.css change against both Reduce motion paths (app pref On/Off/Follow Windows) and the test that covers it. Done when the report separates seen-on-screen from code-only and lists untested areas.
2. Write the visual + usability tables (element | board | app | difference | severity | PASS/FAIL). Done when every earlier finding (1 medium, 5 low) has a verdict.
3. High/medium left → ONE fix task 3462ic121b1a + a new review 3462ic121b1b with full headers and inherited decisions; otherwise record PASS. Manager owns SIGNOFF.
4. Update STATE, commit the report (subject ends with agent name). Stop after this task.

## Manager decisions (inherited)
- No code, token, baseline or protected-data changes in a review.
- Pulse-forever-without-timeout and re-pulse after open were accepted as notes (low), not fix items.

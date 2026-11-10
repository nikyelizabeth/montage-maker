# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-speed-budgets-b
Release: 1.6.9
Lane: A
Size: small
Depends: UX-speed-budgets-b
Owns: planning/reports/UIREVIEW-UX-speed-budgets-b.md, planning/reports/fidelity/ux-speed/, planning/queue (one fix task and its review only)
Must-not-touch: src/, native/, scripts/, test/, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: independent image inspection; existing hardware-locked harness only for missing evidence

## Goal
Independently review the inherited Recent cover loading skeleton and lazy-view skeleton from a3072c7c/15bd3489. The Codex continuation added measurement tooling only. Read planning/reports/UX-speed-budgets.md, planning/reports/UX-speed-budgets-b.md, planning/templates/UIREVIEW-TEMPLATE.md and the Home target listed in planning/designs/concept/INDEX.md. Evidence includes planning/app/shots/ux-speed-home-1.png and ux-speed-project-1.png (loaded states, not proof of the transient skeleton).

## Platform fit
Reuses: shared Skeleton, existing Home cards and Reduce motion tokens.
Registers: no new commands; keep existing access points.
Specialised: none; loading does not change project content.
Tests: transient-to-loaded state, Reduce motion, every theme, keyboard/focus, usability and board comparison.
New shared pattern?: no.

## Checkpoints
1. Read the target board and all relevant real app images. Capture missing loading-to-content evidence with an isolated existing harness, across every theme. Done when the report distinguishes loaded screenshots from actual transient-state proof and records untested areas honestly.
2. Write visual and usability difference tables per the review template, including duplicated controls, priority, labels, focus and small-window behavior. Done when each difference has severity and a PASS/FAIL verdict; do not infer manager sign-off.
3. For any high/medium finding queue ONE bounded fix task 3462ic121a and a new independent review after it. Done when follow-ups have full headers, acceptance tests and inherited decisions; otherwise record PASS. Manager owns SIGNOFF.
4. Update STATE before validated commit; commit the report, subject ending with the reviewing agent name. Stop after this one review task.

## Manager decisions
- Review prior user-visible work; do not require a new UI implementation merely because the continuation measured existing screens.
- No code, token, baseline or protected-data changes in this review.

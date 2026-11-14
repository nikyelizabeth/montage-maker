# Task

Status: proposed
Model: haiku
Id: CE-help-demo-i18n
Release: 1.6.17
Lane: A
Size: small
Depends: CE-keyboard-first
Owns: docs/help, docs/whats-new, docs/help/COVERAGE.md, resources demo project, src/shared/i18n catalogue entries for this release, test/
Must-not-touch: src/ logic
Tests: help coverage test; i18n pseudo-locale test; full npm test before last commit
Patent: none known
Common: COMMON.md

## Goal
PQ-4 onboarding steps + help pages index for the release, PQ-3 English catalogue extraction for strings added here, PQ-7 one small licence-clean demo project showing monitors, 3-point edit, trim and J cut (Help > What's new), and a fixture-based tutorial "Edit a rough cut with the keyboard" (HD-2 journey stage J4 timeline edit).

## Checkpoints
1. COVERAGE.md lists every user-visible feature of this release with its help page; missing pages written. Done when the coverage test passes.
2. Demo project from planning/spikes-independent synthetic media (generated, no third-party media) + tutorial steps tested by a fixture walk. Done when the demo opens and the steps pass.
3. i18n extraction + pseudo-locale pass. Done when the test is quoted.

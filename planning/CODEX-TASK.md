## STATE (updated 2026-11-19 by Claude)
Last commit: (this commit) CE-help-demo-i18n cp1: 1.6.17 core-editing help coverage footer + helpCoverage1617 test
Done: cp1 (COVERAGE.md manual-add footer for develop-present 1.6.17 pages; test/helpCoverage1617.test.ts 3/3 pass; typecheck exit 0)
Next action: cp2 demo project (monitors, 3-point, trim, J cut) + tutorial "Edit a rough cut with the keyboard" fixture walk; cp3 i18n extraction + pseudo-locale test. Blocker for cp1 completeness: generators, credits, clip-normalize, slow-mo, waveform/meters, marker export help pages exist only on lane-b (not ancestors of develop: a7ca880c5 not in HEAD) — pending merge.
Failing: none
Files in progress (uncommitted): none of mine (other planning/ dirt pre-existing)

# Task

Status: ready
Model: haiku
Agents: claude-opus,claude,cursor
Id: CE-help-demo-i18n
Release: 1.6.17
Lane: A
Size: small
Depends: CE-keyboard-first
Overlap-ok: yes (manager 14:54: 1.6.17 lane A)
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

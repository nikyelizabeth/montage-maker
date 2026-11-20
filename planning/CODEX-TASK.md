## STATE (updated 2026-11-19 by Claude)
Last commit: (this commit) CE-help-demo-i18n final: report + STATE; cp2 c0078d68f before it
Done: cp1 643c21c46 (COVERAGE footer for develop-present 1.6.17 pages; helpCoverage1617 3/3), cp2 c0078d68f (tutorials/rough-cut-keyboard.md; roughCutDemo 4/4; help tests 16/16), full npm test run 2 6155 tests / 6145 pass / 0 fail / 10 skipped, npm run build ok
Next action: none in this task. cp3 (i18n) blocked by Must-not-touch src; follow-up planning/queue/0400a3b-CE-help-i18n-extract.md (runner-promoted). Demo .montage.json + in-app Open demo project need a src task.
Failing: none (full npm test run 1 exited 1 with no visible summary; not reproduced in run 2; see report)
Files in progress (uncommitted): none of mine (other planning/ dirt pre-existing)

# Task

Status: done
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

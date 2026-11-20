## STATE (updated 2026-11-20 by claude)
Last commit: a9eb68f12 (PREP-1.6.17 commit follows this STATE)
Done: cp1, cp2
Next action: runner runs R-release-1.6.17.
Failing: none
Files in progress (uncommitted): none from this task (unrelated dirty tracked paths left alone)

# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: PREP-1.6.17
Release: 1.6.17
Lane: A
Size: small
Depends: QA-1.6.17, FIX-QA-1.6.17-journeys, FIX-QA-1.6.17-ui-gate, FIX-QA-1.6.17-health, QA-1.6.17-rerun, FIX-QA-1.6.17-journey-flakes
Owns: package.json version fields, docs/whats-new, release notes, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, release-auto.ps1, runner files
Tests: npm run typecheck; npm test; npm run build
Common: COMMON.md

## Goal
Release prep: what's-new page for the Core editing workflow, version bump to 1.6.17, HANDOFF/CHECKLIST current, clean main checkout preconditions listed (CURRENT-RULES: golden files LF).

## Checkpoints
1. Latest QA is `Result: done`, no critical/high (check content, never ancestry). Done when quoted.
2. Notes + version + docs committed. Done when full test + build output is quoted.


## Runner 2026-11-20T04:04:04: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


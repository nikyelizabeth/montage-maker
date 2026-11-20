## STATE (updated 2026-11-20 by cursor)
Last commit: 86afdf61e 1.6.17: PREP-1.6.17 waiting on QA-1.6.17 (cursor)
Done: none
Next action: wait for QA-1.6.17 (and rerun 0400z2z) Result: done with no critical/high, then PREP cp1-2.
Failing: none (blocked on Depends: QA-1.6.17 Result: partial)
Files in progress (uncommitted): none from this task (entry dirty: ~544 tracked paths under planning/app, planning/reports, docs/HEALTH.md, etc. — not mine, not committed)

# Task

Status: ready
Model: sonnet
Agents: claude-opus,claude,cursor
Id: PREP-1.6.17
Release: 1.6.17
Lane: A
Size: small
Depends: QA-1.6.17
Owns: package.json version fields, docs/whats-new, release notes, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, release-auto.ps1, runner files
Tests: npm run typecheck; npm test; npm run build
Common: COMMON.md

## Goal
Release prep: what's-new page for the Core editing workflow, version bump to 1.6.17, HANDOFF/CHECKLIST current, clean main checkout preconditions listed (CURRENT-RULES: golden files LF).

## Checkpoints
1. Latest QA is `Result: done`, no critical/high (check content, never ancestry). Done when quoted.
2. Notes + version + docs committed. Done when full test + build output is quoted.

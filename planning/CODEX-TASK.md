## STATE (updated 2026-11-19T22:22:04Z by cursor)
Last commit: (pending this wait commit) CE-debt: 6th wait — Depends CE-help-demo-i18n still not done (cursor)
Done: none
Next action: manager to decide queue-hold (6th waiting); otherwise wait for CE-help-demo-i18n (queue/0400a3, itself Depends CE-keyboard-first queue/0400a2), then run checkpoint 1 (pick one DEBT.md item).
Failing: none (not started; Depends unmet: CE-help-demo-i18n, not done as of 2026-11-19 session 6)
Files in progress (uncommitted): none for this task after wait commit (pre-existing dirty tree listed in report; not committed)

# Task

Status: ready
Model: haiku
Agents: claude-opus,claude,cursor
Id: CE-debt
Release: 1.6.17
Lane: A
Size: small
Depends: CE-help-demo-i18n
Owns: docs/DEBT.md, docs/FLAGS.md, the one module of the debt item chosen (named at checkpoint 1)
Must-not-touch: native/, anything outside the chosen item
Tests: npm run typecheck; the module's covering tests; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
MT-1/MT-3 maintainability: take ONE bounded item from docs/DEBT.md that touches the edit/timeline modules (e.g. TimelineView.tsx size) or retire a flag whose retirement criteria in docs/FLAGS.md are met; record any new flag with retirement criteria. If the register has nothing relevant, write why and finish.

## Checkpoints
1. Pick the item and name exact files and acceptance. Done when written in the report.
2. Do it with tests unchanged in meaning; never remove a recovery fallback. Done when tests are quoted.

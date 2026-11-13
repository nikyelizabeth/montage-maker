# Task

Status: proposed
Model: haiku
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

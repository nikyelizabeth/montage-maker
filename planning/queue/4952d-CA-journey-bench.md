# Task

Status: queued
Id: 4952d-CA-journey-bench
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: planning/app/checks/ (1.8.3 journey checks), docs/journeys/, benchmark budget files for the touched features, docs/HANDOFF.md, docs/CHECKLIST.md, docs/FLAKY.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; the journey and benchmark checks named in checkpoint 1 run through npm run journeys and npm run bench:budgets; full npm test and npm run build before the last commit
Depends: 4952c-CA-demo
Output: validated commit SHA(s), journey and benchmark output, report planning/reports/4952d-CA-journey-bench.md
Coverage: T03 QB WJ (cross-studio journeys, benchmarks, restore and soak)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492033-CA-journey-bench.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Run affected cross-studio journeys with save/close/reopen and real exports, latest same-studio benchmarks and budgets; migration/restore/update rollback and failure soaks.

## Numbered checkpoints
1. Audit: list the journeys this release touches (captions J2/J4/J7, podcast J3, boards and takes J6/J1) and the benchmark budgets that exist; narrow Owns. Done when the journey list and any missing budget are in the report.
2. Implement or extend the journey and benchmark checks for those journeys, including save/close/reopen and a real export. Done when npm run journeys and npm run bench:budgets run with real output recorded and no regression against the previous release.
3. Verify, document, commit: typecheck, full suite and build before the last commit; failure soaks recorded; any fail-then-pass recorded in docs/FLAKY.md; commit `1.8.3 journeys: 4952d-CA-journey-bench ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

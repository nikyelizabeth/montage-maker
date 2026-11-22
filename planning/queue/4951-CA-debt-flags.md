# Task

Status: queued
Id: 4951-CA-debt-flags
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: docs/DEBT.md, docs/FLAGS.md, the changed UI and shared modules of this release only (for D-003 and D-007), matching test/, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; targeted tests for any extracted module; full npm test and npm run build before the last commit
Depends: 4950-CA-take-stacks, 4948-CA-rough-cut-apply, 4942b-CA-podcast-publish
Output: validated commit SHA(s), actual test output, report planning/reports/4951-CA-debt-flags.md
Coverage: MT-1 and MT-3 (debt and flag hygiene)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492029-CA-debt-flags.md (full Goal, numbered checkpoints, binding acceptance). Dependency 4942b added by the planner.

## Goal
Recheck DEBT D-003/D-007 only for changed UI/shared modules: one bounded extraction if measured benefit and preservation tests, otherwise explain no relevant debt. Retire only flags whose gates passed; register new flags with owner/purpose/retirement.

## Numbered checkpoints
1. Audit: list the debt entries and flags touched by this release; measure whether an extraction helps. Done when each D-003/D-007 item is either extracted or explained in the report.
2. Implement at most one bounded extraction with preservation tests, or only update docs/DEBT.md and docs/FLAGS.md. Done when retired flags have passing gates recorded and new flags have owner, purpose and retirement.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 debt: 4951-CA-debt-flags ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

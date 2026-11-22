# Task

Status: queued
Id: 4939-CA-filler-silence-review
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ filler and silence candidate detection (pure logic), src/renderer/ candidate review list (existing components), src/shared/oplayer (batch accept/reject operations), test/ filler silence tests (new test/fillerSilence.test.ts), docs/help/ (text editing page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/fillerSilence.test.ts; full npm test and npm run build before the last commit
Depends: 4938-CA-text-cut-operations
Output: validated commit SHA(s), actual test output, report planning/reports/4939-CA-filler-silence-review.md
Coverage: NF-2 (inventory row, filler and long-silence review)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492018-CA-filler-silence-review.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Adjustable filler-word/long-silence candidate list, editable boundaries, per-item preview/accept/reject, normal batch operations without modifying originals.

## Numbered checkpoints
1. Audit: read the transcript word timing and the batch operation pattern; narrow Owns. Done when the detection thresholds and their defaults are written in the report.
2. Implement candidate detection (pure), the review list with per-item preview/accept/reject and batch accept through normal operations. Done when fixtures cover thresholds, editable boundaries and that accepting a batch is one undo step and the source media is unchanged.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 captions: 4939-CA-filler-silence-review ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

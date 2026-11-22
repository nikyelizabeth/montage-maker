# Task

Status: queued
Id: 4948-CA-rough-cut-apply
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/oplayer (rough cut apply operations on the existing timeline operations), src/renderer/ apply dialog (existing components), test/ rough cut apply tests (new test/roughCutApply.test.ts), docs/help/ (rough cut page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, the document source (unchanged), queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/roughCutApply.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4947-CA-rough-cut-matching
Output: validated commit SHA(s), actual test output, report planning/reports/4948-CA-rough-cut-apply.md
Coverage: SF-9 and DC-7 (inventory rows; apply the reviewed order to the timeline)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492026-CA-rough-cut-apply.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Turn reviewed script/board order into ordinary editable timeline operations with alternatives, full undo, retained source links and document unchanged.

## Numbered checkpoints
1. Audit: read the timeline operation layer and the matching output from 4947; narrow Owns. Done when the operations used are named.
2. Implement apply as ordinary timeline operations with the chosen alternative per line. Done when fixtures show apply then undo restores the timeline, source links are retained and the document bytes are unchanged.
3. Verify, document, commit: Preview frame compared with a real export of the applied cut (pixel difference reported); typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 boards: 4948-CA-rough-cut-apply ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

# Task

Status: queued
Id: 4938-CA-text-cut-operations
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/oplayer (text-to-cut operations using existing normal cut and move operations), src/shared/ common clock and stable source offset helpers, src/renderer/ preview-removal UI (existing components), test/ text cut tests (new test/textCuts.test.ts), docs/help/ (text editing page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/textCuts.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4937-CA-transcript-panel
Output: validated commit SHA(s), actual test output, report planning/reports/4938-CA-text-cut-operations.md
Coverage: NF-2 (inventory row: aligned transcript edits equal manual cuts; reviewable removals; undo)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492017-CA-text-cut-operations.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Translate delete/reorder text into existing normal cut/move operations for Video and DAW audio; preview removals before apply; stable source offsets and common clock, full undo.

## Numbered checkpoints
1. Audit: read the existing cut and move operations and the common clock; narrow Owns. Done when the mapping from a text range to source time is written and no second cut engine is planned.
2. Implement text-range delete and reorder as normal operations with preview before apply. Done when fixtures show a text delete equals the same manual cut (identical timeline and rendered output), preview changes nothing, and undo restores the timeline.
3. Verify, document, commit: Preview frame compared with a real export of the same cut (pixel difference reported); typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 captions: 4938-CA-text-cut-operations ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

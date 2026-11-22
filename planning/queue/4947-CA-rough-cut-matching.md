# Task

Status: queued
Id: 4947-CA-rough-cut-matching
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ script-line matching (pure logic over the existing analysis cache), src/renderer/ review list (existing components), test/ rough cut matching tests (new test/roughCutMatch.test.ts), docs/help/ (rough cut page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, the document source (read only), queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/roughCutMatch.test.ts; full npm test and npm run build before the last commit
Depends: 4934-CA-alignment, 4945-CA-storyboard-board
Output: validated commit SHA(s), actual test output, report planning/reports/4947-CA-rough-cut-matching.md
Coverage: SF-9 (inventory row, script-to-rough-cut matching)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492025-CA-rough-cut-matching.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Match script lines to transcribed clips through existing analysis cache, alternatives per line and confidence; explain unmatched lines, editable review before apply.

## Numbered checkpoints
1. Audit: read the shared analysis cache and the alignment output from 4934; narrow Owns. Done when the cache keys and the confidence source are named.
2. Implement matching with alternatives per line, a confidence value and reasons for unmatched lines; editable review. Done when fixtures show deterministic matches, every unmatched line explained, and the script unchanged.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 boards: 4947-CA-rough-cut-matching ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

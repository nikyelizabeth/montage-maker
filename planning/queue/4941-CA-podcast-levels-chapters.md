# Task

Status: queued
Id: 4941-CA-podcast-levels-chapters
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ per-speaker levelling and chapter markers (existing loudness targets), src/shared/oplayer (level and chapter operations), src/renderer/ chapter list (existing components), test/ podcast level and chapter tests (new test/podcastLevels.test.ts), docs/help/ (podcast page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/podcastLevels.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4940-CA-podcast-preset, 4939-CA-filler-silence-review
Output: validated commit SHA(s), actual test output, report planning/reports/4941-CA-podcast-levels-chapters.md
Coverage: NF-8 (inventory row, levels, transcript and chapters)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492020-CA-podcast-levels-chapters.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Wire existing per-speaker levelling/loudness targets, transcript and chapter markers through ordinary operations; preserve raw takes and actual derived outputs/recipes.

## Numbered checkpoints
1. Audit: read the existing per-speaker levelling and loudness target code; narrow Owns. Done when the reused targets are named.
2. Implement per-speaker level targets and chapter markers through the operation layer. Done when fixtures show raw takes are unchanged after levelling, chapter markers follow transcript edits, and recipes are stored with derived outputs.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 podcast: 4941-CA-podcast-levels-chapters ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

# Task

Status: queued
Id: 4934-CA-alignment
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ alignment adapter interface and mismatch report model, src/main/ local alignment job, src/renderer/ review panel (existing transcript/text components), test/ alignment tests (new test/alignment.test.ts), docs/help/ (captions page), docs/DEPENDENCIES.md, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/alignment.test.ts; full npm test and npm run build before the last commit
Depends: 4925-CA-K9-timed-track
Output: validated commit SHA(s), actual test output, report planning/reports/4934-CA-alignment.md
Coverage: DO-1 (inventory row, script-to-caption alignment)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492013-CA-alignment.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Use licence-clean local forced alignment adapter for exact script text, word timing and explicit mismatch report, never silently rewriting the source document.

## Numbered checkpoints
1. Audit and licence review: choose a local aligner only after a licence review recorded in docs/DEPENDENCIES.md (permissive or own code; no GPL/AGPL). If none is reachable, write a DEFERRED row and report blocked. Done when the adapter interface and licence are in the report.
2. Implement the adapter interface, word timing output and mismatch report (speech vs script). Done when fixtures show exact-match alignment, a mismatch report for a changed line, and that the source script is byte-identical after alignment.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 captions: 4934-CA-alignment ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

# Task

Status: queued
Id: 4949-CA-take-recognition
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ relationship graph (existing, extend only), src/shared/ take candidate detection (audio fingerprint, transcript alignment, framing similarity), test/ take recognition tests (new test/takeRecognition.test.ts), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/takeRecognition.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4934-CA-alignment
Output: validated commit SHA(s), actual test output, report planning/reports/4949-CA-take-recognition.md
Coverage: SP-1 and PW-9 (take recognition; inventory rows)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492027-CA-take-recognition.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend existing relationship graph with alternate-take candidates from audio fingerprints, script/transcript alignment and framing similarity for same line/shot/musical part; preserve confidence and provenance.

## Numbered checkpoints
1. Audit: read the relationship graph from the AI-foundation work and the fingerprint and alignment outputs; narrow Owns. Done when the graph node and edge types to extend are named and no duplicate-detection code is rebuilt (SP-1 duplicates and grouping are reused).
2. Implement take candidates as graph edges with confidence and provenance. Done when fixtures show same-line takes linked, different lines not linked, and each edge carries its source and confidence.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 takes: 4949-CA-take-recognition ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11
Release: 1.8.11
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5242-5252 all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11.md

## Goal
Review every commit of part A and each haiku task independently, security/data integrity first. Trace PF2-4 (titles, graphics, captions, change tracking, per-language export) to evidence, consent/licence/migration approvals and real parity/recovery evidence. Follow CURRENT-RULES review roles; never infer approval.

## Numbered checkpoints
1. Audit (shared): list commits since the previous release and the task files they satisfy.
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes scheduled before QA (queue files numbered before 5275); no unresolved critical/high; accepted findings, deferred risks and platform gaps recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11e
Release: 1.8.11e
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5278c1-5278c5 all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11e.md

## Goal
Independent review of every 1.8.11e commit, security first (hostile definition JSON, protected export, no plaintext temp), RT audio isolation (simulator must not change the launcher/native paths), then schema versioning and bar-alignment correctness. Never infer approval.

## Numbered checkpoints
1. Audit (shared).
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes queued before 5278cx; no unresolved critical/high; accepted findings/deferred risks recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

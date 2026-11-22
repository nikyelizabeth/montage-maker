# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11f
Release: 1.8.11f
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5278d1-5278d5 all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11f.md

## Goal
Independent review of every 1.8.11f commit, security first (writes into engine project folders confined to the chosen folder, importer scripts contain no network/exec, no SDK files committed, protected export, no plaintext temp), RT audio isolation, licence notes accuracy. Never infer approval.

## Numbered checkpoints
1. Audit (shared).
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes queued before 5278dx; no unresolved critical/high; accepted findings/deferred risks recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

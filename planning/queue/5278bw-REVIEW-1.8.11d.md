# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11d
Release: 1.8.11d
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5278b1-5278b5 all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11d.md

## Goal
Independent review of every 1.8.11d commit, security first (encrypted dialogue/script storage, CSV hostile input, local-only alignment with no upload, protected takes, no plaintext temp), then engine-profile correctness against documented engine rules and bank manifest integrity. Never infer approval.

## Numbered checkpoints
1. Audit (shared).
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes queued before 5278bx; no unresolved critical/high; accepted findings/deferred risks recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

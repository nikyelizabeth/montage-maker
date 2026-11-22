# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11c
Release: 1.8.11c
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5278a1-5278a6 all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11c.md

## Goal
Independent review of every 1.8.11c commit, security first (protected asset export, plaintext temp, path traversal in naming templates, overwrite confirmation, manifest parsing of hostile input), then determinism and loop-metadata correctness. Never infer approval.

## Numbered checkpoints
1. Audit (shared).
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes queued before 5278ax; no unresolved critical/high; accepted findings/deferred risks recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

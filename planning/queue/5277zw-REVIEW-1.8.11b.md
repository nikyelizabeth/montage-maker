# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.11b
Release: 1.8.11b
Lane: A
Size: small
Owns: bounded release fixes/tests; docs/; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; targeted reproductions; full npm test/build if fixes were made
Depends: 5277za-5277zi all done
Output: commit SHA(s) + planning/reports/REVIEW-1.8.11b.md

## Goal
Independent review of every part B commit and each haiku task, security first (consent, provider upload, voice rights, protected derivatives, RT audio isolation), then UX-11 direction invariants and parity/recovery evidence. Never infer approval.

## Numbered checkpoints
1. Audit (shared).
2. Review. Done when: ranked findings with file/symbol evidence; small fixes tested, larger fixes queued before 5277zx; no unresolved critical/high; accepted findings/deferred risks/platform gaps recorded.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).

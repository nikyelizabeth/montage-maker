# Task: 1.8.7 slice A - review of slice A commits (M87-REVIEW-A)

Status: queued
Model: sonnet
Id: M87-REVIEW-A
Release: 1.8.7
Lane: A
Size: small
Depends: M87-T03-A
Owns: docs/ review findings, test/ targeted regressions, exact reviewed in-scope files only
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules
Tests: targeted tests for each fix, npm run typecheck
Output: review report with ranked findings and accepted/deferred list

Preservation: REVIEW-* rule (CURRENT-RULES section 3).

## Goal and acceptance
Review every commit since the previous release against its task file, security first (protected media, keys, RT safety, migrations), then fix small items and follow up the rest. Use qa-engineer and senior-engineer only for this whole-slice gate, never both for the same step.

## Numbered checkpoints
1. List the slice A commits (`git log --oneline` since the last release tag, not tags themselves). Done when the list is in the report.
2. Review against the task files; record findings. Done when each finding has a verdict.
3. Fix small findings with targeted tests; put the rest in HANDOFF "Unresolved issues". Commit fixes `1.8.7 music: M87-REVIEW-A ... (Claude)`. Update STATE first.

## Manager decisions
- Model sonnet (security and RT are in scope).
- Review agents are read-only; this task decides what to act on.

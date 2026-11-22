# Task

Status: queued
Id: MT1-debt-cleanup-1
Release: 1.8.10
Lane: A
Agents: claude
Model: haiku
Size: medium
Owns: docs/DEBT.md, src/shared/ (cleanup of items named in DEBT.md only), test/ (for changed items only)
Must-not-touch: stable checkout/data, runner infrastructure, security, encryption, recovery and recording code
Tests: npm run typecheck; the test files covering each changed item
Depends: AI-A-project-operations
Output: validated commit SHA, test output, DEBT.md delta

## Goal
MT-1 maintainability: one debt or cleanup batch from docs/DEBT.md, chosen from items touching the AI and assistant code this release changes. Skip the batch and say why if the register has nothing relevant.

## Numbered checkpoints
1. Read docs/DEBT.md and pick up to three items in the AI, assistant or enhance area. Done when the list and reasons are in the report.
2. Make each cleanup without behaviour change. Done when the covering tests pass with real output.
3. Update docs/DEBT.md statuses; commit.

## Binding
planning/replan/1.8.10-common-rules.md. No unrelated refactor.

## Manager decisions
- Cleanup only; no behaviour change. Anything that changes behaviour goes to a new queue file.

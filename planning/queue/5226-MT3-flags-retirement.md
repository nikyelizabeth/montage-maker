# Task

Status: queued
Id: MT3-flags-retirement
Release: 1.8.10
Lane: A
Agents: claude
Model: haiku
Size: small
Owns: docs/FLAGS.md, src/shared/ (flag definitions only, for flags whose retirement criteria are met), test/ (for changed flags only)
Must-not-touch: stable checkout/data, runner infrastructure, any fallback needed for project recovery (never remove)
Tests: npm run typecheck; the test files covering each changed flag
Depends: AI-routing-per-task
Output: validated commit SHA, test output, FLAGS.md delta

## Goal
MT-3: every new temporary flag or legacy path from this release has an entry in docs/FLAGS.md with retirement criteria; remove flags whose criteria are already met, except recovery fallbacks.

## Numbered checkpoints
1. Read docs/FLAGS.md; list the flags added in this release (AI, enhance, music) and check retirement criteria. Done when the list is in the report.
2. Add FLAGS.md entries for new flags with criteria; remove flags whose criteria are met (never recovery fallbacks). Done when typecheck and the covering tests pass.
3. Commit.

## Binding
planning/replan/1.8.10-common-rules.md, rule 11 (never weaken recovery tests).

## Manager decisions
- Recovery fallbacks are never removed by this task.

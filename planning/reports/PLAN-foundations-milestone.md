# PLAN-foundations-milestone — report

Agent: claude-opus
Result: done
Journey status: unchanged (planning only, no product code).

## What / why
Wrote the Foundations milestone as asked: only ADOPT NOW / CONTRACTS ONLY items from 3514q, each task with size/risk, adapter/migration, rollback, acceptance tests and go/no-go gate.
FOUNDATIONS-PLAN.md (lane B, manager-promoted) had already planned Stage 1 and FC1–FC6 were executed, so the milestone builds on it instead of re-planning: it records Stage 1 evidence, names the four gaps that block formal Stage 1 exit, and plans Stage 2.

## Files
- `planning/roadmap/FOUNDATIONS-MILESTONE.md` (new) — S1 evidence table, milestone task list, later stages, decisions, owner question.
- `planning/replan/proposed-tasks/foundations/FS1z-stage1-exit-evidence.md` — FC1a unknown top-level fields (test/foundations/projectCompatibility.test.ts:109 asserts they are dropped today), J1 --protected, test:rt under QUIET, ADR-002 + scorecard evidence.
- `.../FS2a-time-contract-module.md`, `FS2b-atomic-cross-studio-op-groups.md`, `FS2c-ai-validated-ops-governance.md`, `FS2d-cir-v0-paper.md`.
- `planning/roadmap/RELEASE-MAP.md` — Foundations row points to the milestone file; nothing renumbered.

## Tests
None run: docs/planning-only diff, no code changed (Must-not-touch: product code).

## Decisions (claude-opus)
1. Dependency "3514q reviewed by the owner" treated as met: owner approved the replan built on 3514q (2026-11-09 22:50) and restored Foundations (22:57); manager promoted FC1–FC6.
2. Proposed tasks placed in `planning/replan/proposed-tasks/foundations/`, not `planning/queue/`: the task text requires an owner yes before the first implementation task becomes ready.
3. FC2 counted as done via UX-never-lose-work / -b (commits 1184e11b, 12dfe30f, 8914fae1).

## Needs owner (one question)
Approve the milestone list (FS1z → FS2a/b/c → FS2d)? Recommendation: yes, FS1z first.

## Follow-ups
Manager places FS1z after the owner says yes. No queue file created (by design, see decision 2).

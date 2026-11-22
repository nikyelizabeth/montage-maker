# Task

Status: queued
Id: REVIEW-1.8.10
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: planning/reports/REVIEW-1.8.10.md, planning/queue/ (follow-up fix files only)
Must-not-touch: stable checkout/data, runner infrastructure, product code (review only; small fixes may be queued)
Tests: none beyond reading the diff and the test output supplied by the builders
Depends: PQ5-platform-coverage, MT1-debt-cleanup-2, MT3-flags-retirement, MT6-runtime-support-check, PQ3-i18n-extraction, PQ7-demo-project, UIREVIEW-1.8.10
Output: planning/reports/REVIEW-1.8.10.md with ranked findings

## Goal
Review every commit of this release against its task file, security first. Review the haiku tasks of this release (5223, 5224, 5226, 5227, 5228, 5229 and any other haiku task) because the release map requires a sonnet check of them before QA.

## Numbered checkpoints
1. Security first: keys (5203, 5205), project operations and audit (5204, 5206), protected media, face data and encrypted cache (5209b, 5215, 5220), consent gates (5217), model licences (5207, 5222). Done when each is marked pass or finding.
2. Haiku task check and the other tasks against their acceptance lines. Done when each task has a line.
3. Verdict and ranked findings. Small fixes are queued as 5233a; the rest go to HANDOFF "Unresolved issues".

## Binding
planning/replan/1.8.10-common-rules.md. Never quarantine security tests.

## Manager decisions
- Sonnet review; never Opus.
- Run once per release at the review point, not per commit.

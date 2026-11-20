# Task

Status: queued
Model: sonnet
Agents: claude
Id: REVIEW-1.6.18b
Release: 1.6.18
Lane: A
Size: medium
Depends: REVIEW-1.6.18
Owns: planning/reports/REVIEW-1.6.18b.md, docs release/evidence records; small bounded fixes
Must-not-touch: stable checkout/data, runner/release scripts
Tests: npm run typecheck; relevant test files; full npm test + build once at the end
Patent: none known
Common: COMMON.md

## Goal
Finish REVIEW-1.6.18 (see planning/reports/REVIEW-1.6.18.md): review the remaining 1.6.18 commits (core editing CE-*, Library/UI items, recognition-pack additions) against task acceptance, security first, including "no GPL models in product" and "no network without opt-in".

## Checkpoints
1. `git log` the 1.6.18 commits not covered in the report; findings table ranked critical/high/medium/low. Done when every 1.6.18 task id is listed as reviewed.
2. Fix small issues; queue FIX-REVIEW-1.6.18-* before QA-1.6.18 for the rest. Done when no critical/high is unqueued.
3. Optional low items from REVIEW-1.6.18: clear models cache on revoke, DNS-resolved-IP check.

## Manager decisions
- Finding 1 (key relay) already fixed in REVIEW-1.6.18; do not redo.

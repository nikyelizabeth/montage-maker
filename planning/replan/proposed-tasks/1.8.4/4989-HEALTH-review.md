# Task

Status: queued
Model: sonnet
Id: HEALTH-1.8.4
Release: 1.8.4
Lane: A
Size: medium
Depends: HELP-variations-branches, DEBT-flags-1.8.4
Owns: docs/HEALTH.md, docs/DEBT.md, docs/FLAGS.md, docs/FLAKY.md, planning/reports/HEALTH-1.8.4.md
Must-not-touch: stable checkout/data, product code
Tests: npm run health:check; npm run bench:budgets; disaster-recovery drill; clean-checkout build per docs/DEVELOPER-GUIDE.md
Output: report + commit sha

## Goal
MT-7/MT-8/HI health review: update HEALTH.md (five indicators with trends), review DEBT/FLAGS/FLAKY, health:metrics trends, PQ-9 budgets, migration progress; run a DR drill (restore a project with variations and branches from backup after simulated corruption) and a human-build check on a clean checkout; whole-suite benchmark summary (QB). Propose architecture changes only with evidence; recommend a stabilization release if regression rate is high.

## Numbered checkpoints
1. Indicators. Done when HEALTH.md has the five indicators + trends from real command output.
2. Drills. Done when DR drill and clean-checkout build results are quoted in the report (or marked untested with reason).
3. Commit. Done when findings and follow-ups are recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit on develop as "1.8.4 Variations: HEALTH-1.8.4 ... (Claude)"; update STATE before commit/stop.

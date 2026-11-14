# Task

Status: queued
Model: sonnet
Id: R-release-1.8.4
Release: 1.8.4
Lane: A
Size: medium
Kind: release
Version: 1.8.4
Owns: runner result/report only
Must-not-touch: stable checkout/data, runner/lock/release scripts
Tests: runner output
Depends: prep-1.8.4 and latest QA-1.8.4 Result: done. Keep in queue-hold until prep is done (manager moves it).
Output: runner result, planning/reports/R-release-1.8.4.md

## Goal
Runner only: `release-auto.ps1 -Version 1.8.4`; never hand push/tag/publish. Publishes automatically (private draft per owner rules) after the gate passes; refuses unresolved critical/high or stale QA. Afterwards copy planning/release-result.md to the report.

## Numbered checkpoints
1. Inspect. Done when QA/prep reports and SHAs are linked.
2. Execute. Done when real runner output and platform artifacts are recorded, or the exact error with no bypass.
3. Record. Done when report + STATE are updated.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report on develop as "1.8.4 Variations: R-release-1.8.4 ... (Claude)"; update STATE before commit/stop.

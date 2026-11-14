# Task

Status: queued
Model: sonnet
Id: R-release-1.8.4b
Release: 1.8.4b
Lane: A
Size: medium
Kind: release
Version: set by the manager at activation (see 00-overview.md "Version label")
Owns: runner result/report only
Must-not-touch: stable checkout/data, runner/lock/release scripts
Tests: runner output
Depends: prep-1.8.4b and latest QA-1.8.4b Result: done. Keep in queue-hold until prep is done (manager moves it).
Output: runner result, planning/reports/R-release-1.8.4b.md

## Goal
Runner only: `release-auto.ps1 -Version <chosen version>`; never hand push/tag/publish. Publishes automatically (private draft per owner rules) after the gate passes; refuses unresolved critical/high or stale QA. Afterwards copy planning/release-result.md to the report.

## Numbered checkpoints
1. Inspect. Done when QA/prep reports and SHAs are linked.
2. Execute. Done when real runner output and platform artifacts are recorded, or the exact error with no bypass.
3. Record. Done when the report and STATE are updated.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report on develop as "1.8.4b 3D: R-release-1.8.4b ... (Claude)"; update STATE before commit/stop.

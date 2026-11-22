# Task

Status: queued
Model: sonnet
Id: R-release-1.8.8
Release: 1.8.8
Lane: A
Size: medium
Owns: planning/reports/R-release-1.8.8.md
Must-not-touch: stable checkout/data, runner scripts, manual publish/push/tag
Tests: runner (release-auto.ps1) runs the checks
Depends: prep-1.8.8
Output: planning/reports/R-release-1.8.8.md

Kind: release
Version: 1.8.8

## Checkpoints
1. Record the preceding prep/QA reports and SHAs. Done when quoted.
2. The runner alone runs `release-auto.ps1 -Version 1.8.8` (kept in queue-hold until prep is done; the manager moves it). Afterwards copy planning/release-result.md to planning/reports/R-release-1.8.8.md and verify the actual artifacts/update metadata per platform without claiming absent files. Releases stay DRAFT/private per the owner's distribution rules.
3. Record evidence in STATE/log. Failure stays partial/blocked; never publish by hand.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding).

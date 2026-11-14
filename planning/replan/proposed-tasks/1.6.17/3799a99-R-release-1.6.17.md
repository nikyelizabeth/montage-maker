# Task

Status: proposed (place in queue-hold; the manager moves it after PREP-1.6.17 is done)
Model: sonnet
Id: R-release-1.6.17
Release: 1.6.17
Lane: A
Size: small
Depends: PREP-1.6.17
Kind: release
Version: 1.6.17
Owns: release records only
Must-not-touch: everything else
Common: COMMON.md

## Goal
The runner ONLY executes `release-auto.ps1 -Version 1.6.17` after QA/prep; afterwards copy planning/release-result.md to planning/reports/R-release-1.6.17.md. Never publish, push or tag by hand. Releases repo stays private; drafts only.

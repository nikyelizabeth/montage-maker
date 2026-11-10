# Task
Status: proposed
Model: sonnet
Agents: runner
Id: R-release-1.6.12
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: prep-1.6.12
Owns: none (runner release-auto.ps1)
Must-not-touch: hand publish
Tests: release-auto.ps1 checks
Start-NOW: no
Cursor-suitable: no

# Goal
Kind: release; Version: 1.6.12. Runner-only automatic release after gate passes. Never hand publish/push/tag.

## Checkpoints
1. Runner executes release-auto.ps1. Done when planning/release-result.md copied to reports/R-release-1.6.12.md.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Licence-clean only; no GPL without owner review; no purchases.
- Commit rule: after relevant tests pass, commit with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

Kind: release`nVersion: 1.6.12

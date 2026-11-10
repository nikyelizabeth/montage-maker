# Task
Status: proposed
Model: sonnet
Agents: claude
Id: REVIEW-1.6.12
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: all 1.6.12 feature tasks done or dark
Owns: planning/reports/REVIEW-1.6.12.md only (fixes via follow-ups)
Must-not-touch: stable checkout/data; hand publish/push/tag; weakening QA/security gates
Tests: review diff since previous tag; security first
Start-NOW: no
Cursor-suitable: no

# Goal
Sonnet review of all 1.6.12 diffs (esp. haiku tasks): security, migration, DSP parity, source preservation, help/COVERAGE, licence allowlist.

## Checkpoints
1. Security+recording+plugin isolation pass. Done when no critical/high open or fix tasks filed before QA.
2. Haiku-task spot check. Done when findings recorded; small fixes landed or follow-ups numbered before QA.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Licence-clean only; no GPL without owner review; no purchases.
- Commit rule: after relevant tests pass, commit with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

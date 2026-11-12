# Task
Status: proposed
Model: haiku
Agents: cursor
Id: R14-tutorials
Release: 1.6.14 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: B
Size: medium
Depends: features that newly enable journeys
Owns: docs/help/ tutorials + shots via help:shot
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: COVERAGE; journey tutorial presence
Start-NOW: no
Cursor-suitable: yes

# Goal
HD-1/2: feature help what/how/shortcuts/limits/troubleshooting; tutorials for J1 stage5, J3, DAW journeys 3/4/6/7 with real screenshots.

## Checkpoints
1. Tutorials for newly possible stages. Done when COVERAGE lists them.
2. Shots committed via help:shot. Done when images present.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

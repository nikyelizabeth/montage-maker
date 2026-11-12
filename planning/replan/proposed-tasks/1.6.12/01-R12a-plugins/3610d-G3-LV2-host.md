# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12a-G3-LV2
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12a-G3-licence-matrix; R12a-G3-CLAP seams
Owns: native/audio-service/ LV2 host (Linux primary), test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests for audited symbols; full npm test + npm run build before last commit of task; native checks if native touched; Linux host tests
Start-NOW: no
Cursor-suitable: no

# Goal
G-3 LV2 (Linux primary): scan/host/state/editor/PDC/missing recovery via OOP host. Other platforms labelled honestly.

## Checkpoints
1. Linux fixture LV2 path complete. Done when tests PASS or gaps filed.
2. Platform labels + help. Done when matrix updated.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

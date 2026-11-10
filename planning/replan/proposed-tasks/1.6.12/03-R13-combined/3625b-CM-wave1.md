# Task
Status: proposed
Model: sonnet
Agents: claude
Id: R13-CM-wave1
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R13-transport; analysis energy if available else stub labelled
Owns: Music Video studio CM-1/2/7/8, shared mixer drawer, test/, docs/help/, designs fidelity
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; qa:ui touched pages
Start-NOW: no
Cursor-suitable: no

# Goal
CM wave1: song energy curve (CM-1), suggested cuts (CM-2), shot coverage strip (CM-7), stem mixer drawer (CM-8); dock synced video viewer in Music workspace. Mirage visuals (Combined V2+ boards).

## Checkpoints
1. CM-1/CM-7 overlays from analysis. Done when toggle works; theme-aware shots.
2. CM-2 ghost markers Tab/Esc + density. Done when tests+shots.
3. CM-8 stem drawer + docked viewer. Done when shared with Music; help.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

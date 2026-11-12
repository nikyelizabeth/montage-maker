# Task
Status: proposed
Model: haiku
Agents: claude,cursor
Id: R13-send-to
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R13-combined-model
Owns: Send-to foundation CX-5 + SU-4 Ctrl K, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: partial

# Goal
CX-5 Send-to foundation + SU-4: song↔Video, clip audio→Music, etc. via document/link model; live vs copy shown; Ctrl K Send-to; extension points for later studios. Protected indexes encrypted; explicit uploads only.

## Checkpoints
1. Send-to ops with live/copy badge. Done when unit tests PASS.
2. Ctrl K + context menus + help. Done when shots; security notes in report.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

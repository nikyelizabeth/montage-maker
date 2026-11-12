# Task
Status: proposed
Model: sonnet
Agents: claude
Id: R12b-formats
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12b-dither-src
Owns: export jobs, docs/CODEC-LICENSING.md, notices, test/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; changing export defaults for licensing without owner
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
Exports WAV/FLAC/AIFF/MP3 (+ metadata) via existing jobs; update codec inventory/notices; no silent export-default switch.

## Checkpoints
1. Format matrix via jobs queue. Done when each format fixture exports; notices updated.
2. Help + CODEC-LICENSING. Done when COVERAGE entry + honest patent/copyright notes (no legal conclusions).

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

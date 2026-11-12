# Task
Status: proposed
Model: opus
Agents: claude-opus
Id: R12b-meter-place-MT1
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: R12a-contract-audit; DAW-GAP-MT1-meter-engine (canonical)
Owns: planning only at place-time — promote DAW-GAP-MT1; do not fork DSP spec
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: see DAW-GAP-MT1
Start-NOW: yes (manager can place MT1 now)
Cursor-suitable: no

# Goal
Placement wrapper: land DAW-GAP-MT1 (lock-free meter tap + LUFS/TP/LRA) as the mastering meter core for 1.6.12. Do not duplicate acceptance — copy Depends/Tests from MT1.

## Checkpoints
1. Manager places DAW-GAP-MT1 into queue with Release 1.6.12. Done when queue file exists and this wrapper marked superseded.
2. Builder completes MT1 checkpoints. Done when MT1 report Result done.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Acceptance (from inventory DAW-F / MX-9 meters)`nLUFS/true-peak meters with declared tolerances; RT-safe tap; no GPL libebur128 in-process without licence review.

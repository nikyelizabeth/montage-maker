# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12a-pq2-verify
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12a-contract-audit; promoted FC1-project-compatibility-corpus (prefer place FC1 first)
Owns: test/ (corpus), docs/ (migration notes), src/shared/ project format only if gaps proven
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; irreversible format cutover without backup tests
Tests: npm run typecheck; targeted tests for audited symbols; full npm test + npm run build before last commit of task; native checks if native touched; migration corpus; kill-mid-migrate recovery
Start-NOW: no (needs FC1 placement)
Cursor-suitable: no

# Goal
PQ-2 readiness gate before Combined data changes: versioned formats, atomic backed-up migrations, unknown-field preserve, newer-format refusal, restore-copy, encrypted protected backups, rotation. QA blocker if incomplete when Combined ships.

## Checkpoints
1. Verify FC1 corpus covers oldest→current. Done when open/migrate tests PASS quoted or gaps filed as fix tasks before Combined.
2. Prove backup-before-migrate + newer refusal + restore-copy. Done when tests PASS; protected backups encrypted.
3. Document Combined schema additive plan (optional music/video sections) without breaking video-only. Done when ADR/note + tests for round-trip.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

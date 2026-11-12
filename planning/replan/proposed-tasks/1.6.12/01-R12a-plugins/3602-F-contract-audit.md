# Task
Status: proposed
Model: sonnet
Agents: claude,cursor
Id: R12a-contract-audit
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12a-PQ8-refresh
Owns: planning/reports/, docs/roadmap/DAW-TRACEABILITY-2026-11-04.md (at activation), this pack notes only until manager places
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; product code unless fixing audit typos in comments
Tests: none for audit-only; if code touched: typecheck + targeted
Start-NOW: yes (docs portion)
Cursor-suitable: partial (traceability/docs)

# Goal
Audit current code, CHECKLIST, prior DAW reports/ADRs, and source-acceptance ledger lines for 1.6.12 family. Bind each requirement to a proposed task Id and concrete symbols. Refresh DAW-TRACEABILITY at activation (manager).

## Checkpoints
1. Inventory implemented vs missing for mastering meters, strip, Combined model, G-3/G-4/EP-2. Done when gap table cites paths/symbols.
2. Map every applicable source-acceptance line to a task Id in this pack (or DEFERRED). Done when no orphan acceptance lines for in-scope inventory rows.
3. Record already-verified work to skip. Done when report lists do-not-redo evidence SHAs.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Inventory rows preserved`nDAW-F, SH-4, ARCH-2/3/6, MX-6..10, MU-4/9, MS-5, NF-6, CX-5, ST-5, PQ-2/4/8, G-3, G-4, EP-2, CM-1..8 (routed to R13), SE-2/4/8.

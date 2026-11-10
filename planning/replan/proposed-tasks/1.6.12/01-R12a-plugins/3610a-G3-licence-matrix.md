# Task
Status: proposed
Model: haiku
Agents: cursor
Id: R12a-G3-licence-matrix
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: B
Size: small
Depends: none (docs)
Owns: docs/DEPENDENCIES.md, planning/legal/ or planning/reports/ (licence excerpts notes), planning/roadmap/DEFERRED-FEATURES.md if needed
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; committing proprietary SDK blobs; linking SDKs
Tests: none (docs)
Start-NOW: yes
Cursor-suitable: yes

# Goal
G-3 precondition: verify CLAP (MIT), LV2 (ISC), AU (Apple SDK) licence texts from primary sources; record obligations; any non-permissive term → DEFERRED-FEATURES row (never silent drop). VST2 explicitly out.

## Checkpoints
1. Collect primary-source licence URLs + verbatim key clauses. Done when report table: format|licence|verified date|ship ok?.
2. Update DEPENDENCIES draft rows / DEFERRED rows. Done when no ambiguous ship decision.
3. List SDK fetch instructions for builders (no blobs in git). Done when README/legal note exists.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

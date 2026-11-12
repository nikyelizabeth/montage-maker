# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12b-G4-VCA-macros
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12b-strip-core
Owns: mixer VCA/groups/macros model+UI, test/, docs/help/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
G-4: VCA groups (relative level/mute, no audio summing, VCA automation); mixer/track macros (one control → many params with ranges/curves); group attributes (volume/pan/mute/solo/arm/select/sends) + nested groups; spill/flip (MIXER-UX).

## Checkpoints
1. VCA data model + automation without summing. Done when unit tests prove relative control + undo.
2. Macros + group attributes + nested groups. Done when fixtures PASS.
3. Spill/flip UI + help. Done when harness shots; no Resolve visual copy.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

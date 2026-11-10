# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R13-transport
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R13-combined-model; FC3-sync-time-music-video
Owns: AV transport contract, drift correction, test/, docs/spec timing
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; sync fixtures deterministic
Start-NOW: no
Cursor-suitable: no

# Goal
Shared AV transport: in Combined, audio service is clock master; video follows latency-compensated position; rational frames/samples/ticks/tempo offsets; drift correction; sync playback/scrub.

## Checkpoints
1. Contract + property tests with FC3. Done when conversions+drift tests PASS.
2. Scrub/seek/loop A/V sync ≤1 frame on fixture. Done when quoted; else fix task.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

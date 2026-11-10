# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R13-combined-mix
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R13-transport; M1-music-video-gaps P0; manager rendering-migration note for ARCH-6 step2
Owns: Combined preview/export mix via audio service, feature flag, FFmpeg video path, test/, docs/FLAGS.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; removing FFmpeg video pipeline; GPU compositor
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; preview/export parity
Start-NOW: no
Cursor-suitable: no

# Goal
ARCH-6 step2: Combined preview audio + export mix rendered by audio service behind flag with parity tests and old path fallback; keep FFmpeg video pipeline; no GPU compositor. Coordinates M1 P0 song-into-export.

## Checkpoints
1. Flag + service mix path + fallback. Done when FLAGS.md retirement criteria set; parity tests exist.
2. Preview/export A/V parity on fixture. Done when hashes/tolerances quoted; music present in export.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

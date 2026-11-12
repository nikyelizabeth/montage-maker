# Task
Status: proposed
Model: haiku
Agents: claude
Id: R14-modulation-video
Release: 1.6.14 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12b-EP2-modulation; R13-transport
Owns: music-driven visual modulation, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
ARCH-3: time-indexed audio envelopes/MIDI drive panel scale/opacity/position/colour/effects via shared automation (music-driven visual modulation).

## Checkpoints
1. Map modulators to video params. Done when fixture PASS.
2. Help + Combined beat-pulse preview hooks. Done when shots.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Owner 2026-11-11 19:24 PT (ADDENDUM-OWNER-DAW-EXTRAS-2026-11-11.md)
Use the universal target registry from R12b-EP2-modulation (no second system). Scope also: text/title parameters as targets, and a "kick drum -> zoom / bass envelope -> effect" preset set for Combined Studio. Model: sonnet (not haiku).

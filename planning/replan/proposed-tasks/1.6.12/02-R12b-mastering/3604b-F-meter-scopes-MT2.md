# Task
Status: proposed
Model: opus
Agents: claude-opus
Id: R12b-meter-scopes-MT2
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: R12b-meter-place-MT1 / DAW-GAP-MT2
Owns: promote DAW-GAP-MT2
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: see MT2
Start-NOW: no
Cursor-suitable: no

# Goal
Place DAW-GAP-MT2 scopes + K-meters / phase correlation for mastering + meter-bridge options (MIXER-UX).

## Checkpoints
1. Promote MT2. Done when queued.
2. Ship scopes with mixer meter options (pre/post, peak/RMS/VU/K/LUFS, ballistics). Done when MT2+options acceptance met; help+shots.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

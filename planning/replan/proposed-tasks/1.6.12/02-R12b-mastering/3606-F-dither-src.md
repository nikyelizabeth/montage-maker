# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12b-dither-src
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12b-meter-place-MT1
Owns: native/audio-service/ SRC+dither, export path, test fixtures, docs/CODEC-LICENSING.md if needed
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; deterministic fixture vectors
Start-NOW: no
Cursor-suitable: no

# Goal
Licensed/deterministic sample-rate conversion + final-stage dither; sample-rate/bit-depth/mono-stereo export controls. Licence-clean SRC only.

## Checkpoints
1. Choose/implement SRC+dither with DEPENDENCIES row. Done when licence ok and offline fixtures match tolerances.
2. Export controls + help. Done when WAV bit-depth/SR matrix tests PASS.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

# Task
Status: proposed
Model: haiku
Agents: claude
Id: R12b-targets-ui
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: R12b-targets-sources; R12b-meter-place-MT1
Owns: mastering/loudness preset UI, test/, docs/help/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: no

# Goal
MX-9 UI: one-click platform loudness targets using LUFS/TP meters; show measured result + what platform will do.

## Checkpoints
1. Presets apply + readout. Done when tests+shots; values match sources doc.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

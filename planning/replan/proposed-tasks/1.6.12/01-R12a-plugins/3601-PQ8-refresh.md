# Task
Status: proposed
Model: sonnet
Agents: claude
Id: R12a-PQ8-refresh
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: small
Depends: QA-1.6.11 done (verify at activation)
Owns: package.json, package-lock.json, native/ pins, docs/DEPENDENCIES.md, docs/ (support audit notes only)
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; npm audit --omit=dev; full npm test + build before last commit
Start-NOW: yes
Cursor-suitable: no

# Goal
PQ-8: refresh dependencies within current majors; dated Electron/Node/JUCE/FFmpeg support + advisory audit; separate major-upgrade plans only (no silent major bumps). First task of 1.6.12.

## Checkpoints
1. Audit current majors and advisories; record dated support status. Done when report table lists Electron/Node/JUCE/FFmpeg versions, EOL proximity, and whether a major-upgrade task is needed (MT-6).
2. Apply in-major refreshes only; update docs/DEPENDENCIES.md licences. Done when npm audit --omit=dev quoted; lockfile committed; no GPL sneaking into product path.
3. Verify. Done when typecheck + full test/build output quoted; commit with Id.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

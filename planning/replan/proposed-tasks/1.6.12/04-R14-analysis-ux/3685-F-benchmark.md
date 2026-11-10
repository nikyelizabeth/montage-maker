# Task
Status: proposed
Model: haiku
Agents: cursor
Id: R14-music-benchmark
Release: 1.6.14 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: B
Size: medium
Depends: mastering features landed enough to drive M4/M5 paths
Owns: docs/benchmarks/, harness extensions for mixing path, reports/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; installing Reaper/Ableton
Tests: bench harness; QUIET where required
Start-NOW: partial (gap harness design NOW)
Cursor-suitable: yes

# Goal
Full Music benchmark run vs installed Reaper/Ableton only if owner installed; else Mirage-only with gaps listed. Include mixing/mastering path (EQ/comp/plugin chain M4, loudness M5), bounce-vs-RT null if feasible, export hash stability investigation from QB gaps.

## Checkpoints
1. Extend harness for M4/M5. Done when path runs without reference apps.
2. Record results + gaps. Done when internal benchmark md updated; no installs by agents.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

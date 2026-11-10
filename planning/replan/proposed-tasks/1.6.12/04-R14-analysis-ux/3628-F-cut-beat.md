# Task
Status: proposed
Model: haiku
Agents: claude
Id: R14-cut-beat-K7
Release: 1.6.14 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R14-beats; FC3 anchors; planning/queue-hold/0510-9a07-K7-beat-sync.md criteria (preserve every line)
Owns: cut-to-beat for panels/transitions, test/, docs/, journeys
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; K7 full criteria; preview/export pixel compare where required
Start-NOW: no
Cursor-suitable: no

# Goal
K7 cut-to-beat: fit scene/clip/panel/transition to every Nth beat 1/2/4/bar; strength/tolerance; one undo; guided creation. Merge old K7 criteria without dropping any line.

## Checkpoints
1. Implement cut-to-beat with K7 checklist. Done when every K7 line checked in report.
2. Preview/export parity evidence. Done when quoted or waiting named.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

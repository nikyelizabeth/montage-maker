# Task
Status: proposed
Model: haiku
Agents: claude,cursor
Id: R12b-master-ui
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12b-meter-place-MT1
Owns: src/renderer/ music mastering UI, shared components, docs/help/, test/ui as needed
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; new one-off controls outside design-system
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; npm run qa:ui for touched pages when UI lands
Start-NOW: no
Cursor-suitable: partial (help/shots if Owns disjoint)

# Goal
Mastering chain UI: order, bypass, gain staging, monitor levels, reference A/B with loudness matching. Visual target Music Master assistant (MainV6) intent — Mirage look, not a Resolve copy. Behind unfinished labels if DSP incomplete.

## Checkpoints
1. Wire chain UI to existing inserts/master bus using shared components. Done when bypass/order/gain work with undo; no mock meters.
2. Reference A/B loudness-matched compare. Done when unit/harness proves match toggle; help page.
3. Platform fit + shots (Mirage/Light/HC). Done when difference table vs board in report.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Platform fit
- Reuses: design-system mixer/meter primitives, command registry
- Registers: mastering commands in commands.ts
- Specialised: Music master chain layout
- New shared pattern?: no

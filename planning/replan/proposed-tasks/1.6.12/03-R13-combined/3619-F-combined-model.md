# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R13-combined-model
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12a-pq2-verify; FC1; SH-4/workspace lifecycle spec
Owns: project model optional music/video sections, migrations+backup, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; destructive migration without backup
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; migration corpus; newer refusal
Start-NOW: no
Cursor-suitable: no

# Goal
SH-4 / Combined model: one project with optional music and video sections; nondestructive reversible attach both directions; live link vs cached mix vs frozen stem shown clearly; revision/assets/identity/undo/autosave preserved; derived kind never blocking; honest empty states.

## Checkpoints
1. Schema additive fields + migration backup. Done when old projects open; tests PASS.
2. Link modes live/cached/frozen visible in model. Done when unit tests + UI status hooks.
3. Help + journey notes. Done when COVERAGE; Flags.md entry for any new flag with retirement criteria.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

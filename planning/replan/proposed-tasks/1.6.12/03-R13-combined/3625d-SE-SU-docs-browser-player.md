# Task
Status: proposed
Model: haiku
Agents: claude,cursor
Id: R13-SE-SU-surface
Release: 1.6.13 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R13-send-to
Owns: SE-2/4/8, Documents/Browser/Player consistency items for this milestone, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched
Start-NOW: no
Cursor-suitable: partial

# Goal
SE-2 content search (on-device), SE-4 review comments pins, SE-8 hover effect previews; Documents suggesting mode + lyric sheet follow; Browser Send-to with source+licence; Player Compare A/B + timestamped comments. Split to ≤large follow-ups as needed.

## Checkpoints
1. SE-2/4/8 minimal vertical slice. Done when each has tests or labelled partial with follow-up file.
2. Documents/Browser/Player items that are in-scope. Done when help+shots; remainder listed in 90-DEFERRED.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

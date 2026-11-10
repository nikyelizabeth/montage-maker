# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12b-EP2-modulation
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12b-G4-VCA-macros; DAW-E7 automation
Owns: modulation engine (LFO/env/step/follower/MIDI-MPE), param link, test/, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; RT-safe modulation; project save/restore
Start-NOW: no
Cursor-suitable: no

# Goal
EP-2 general modulation: LFO/envelope/step/audio follower/MIDI-MPE modulators on any built-in or plugin parameter; depth/range/curve; parameter linking; polyphonic where supported; automation+modulation combine predictably; saved; undoable.

## Checkpoints
1. Modulator types + assignment model. Done when unit tests cover combine rules.
2. Plugin param + built-in targets. Done when integration tests PASS.
3. Help + Music Channel view hooks (MusicChannelV7 intent). Done when shots+COVERAGE.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

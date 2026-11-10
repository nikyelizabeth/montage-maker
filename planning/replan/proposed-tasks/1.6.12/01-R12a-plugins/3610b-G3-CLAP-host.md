# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12a-G3-CLAP
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12a-G3-licence-matrix; queue DAW-E2..E6b VST3 host path (3520-3566)
Owns: native/audio-service/ plugin host/scanner (CLAP), protocol, test/, docs/help/music/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; GPL plugin SDKs; in-process unsafe load bypassing quarantine
Tests: npm run typecheck; targeted tests for audited symbols; full npm test + npm run build before last commit of task; native checks if native touched; test:native; plugin crash isolation drills
Start-NOW: no
Cursor-suitable: no

# Goal
G-3 CLAP (all platforms): scan, quarantine, host via same OOP isolation modes as VST3 (AE-1), state save/restore, editor windows, latency/PDC report, missing-plugin recovery. Tested vs unverified labelled per platform.

## Checkpoints
1. Wire CLAP scan+quarantine parallel to VST3. Done when scanner tests PASS; unsigned/fail quarantined.
2. Host process load/state/editor/PDC. Done when fixture CLAP plugin round-trips state; latency in PDC; isolation modes exercised.
3. Missing-plugin recovery + help page. Done when reopen project with missing CLAP is non-destructive; help+shots; Win tested, macOS/Linux labelled.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

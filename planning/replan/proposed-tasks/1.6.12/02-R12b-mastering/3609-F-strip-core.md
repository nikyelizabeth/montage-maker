# Task
Status: proposed
Model: sonnet
Agents: claude-opus
Id: R12b-strip-core
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: R12b-meter-place-MT1; DAW-GAP-SC1; DAW-GAP-SC2; 1.6.11 inserts path
Owns: native DSP EQ/comp/gate, mixer strip panel, test vectors, docs/help/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; DSP fixture tolerances; RT soak with strip on
Start-NOW: no
Cursor-suitable: no

# Goal
MX-6 core: parametric EQ with analyser, compressor, gate/expander; mid/side where meaningful; sidechain inputs. Live curve displays (EQ+analyser; dynamics transfer + GR meters) + mini thumbnails in strip rows (Fairlight-like intent, Mirage visuals).

## Checkpoints
1. DSP fixtures for EQ/comp/gate (+ M/S). Done when error table in report within tolerances.
2. Sidechain key input wired (SC1/SC2). Done when ducking fixture PASS.
3. Editors + strip thumbnails + help. Done when harness shots; undoable; RT-safe.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

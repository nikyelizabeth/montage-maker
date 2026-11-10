# Task
Status: proposed
Model: haiku
Agents: cursor
Id: R12b-targets-sources
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: B
Size: small
Depends: none for docs table; UI Depends R12b-meter-place-MT1
Owns: docs/help/ + docs/benchmarks/ loudness target sources; optional UI later in follow-up if split
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: none for docs; UI follow-up adds tests
Start-NOW: yes
Cursor-suitable: yes

# Goal
MX-9 docs-first: dated primary-source loudness presets (Spotify/YouTube/Apple Music/podcast/EBU R128/ATSC A/85) with predicted normalization notes. UI one-click presets follow in builder task after MT1.

## Checkpoints
1. Source table with URLs/dates/values. Done when docs page committed.
2. File follow-up builder task Id for UI wiring if not same session. Done when follow-up named in report.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

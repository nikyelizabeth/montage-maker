# Task
Status: proposed
Model: haiku
Agents: cursor
Id: R14-whats-new-i18n
Release: 1.6.14 (split from 1.6.12)
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: B
Size: small
Depends: release notes process
Owns: docs/help/ whats-new; i18n extraction for touched areas
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: i18n checks if present
Start-NOW: yes
Cursor-suitable: yes

# Goal
Dismissible What's new + Help replay; PQ-3 i18n extraction for areas touched in this family.

## Checkpoints
1. Whats-new content scaffold. Done when page exists.
2. i18n extract touched strings. Done when pseudo-locale or extract report.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

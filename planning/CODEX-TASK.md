## STATE (updated 2026-11-17 by claude)
Last commit: (see git log, REVIEW-1.6.12 report commit)
Done: checkpoint 1 partial - security-first pass over disc IPC/runner, protocol 39 validation, hardware ping, plugin focus; report planning/reports/REVIEW-1.6.12.md (no critical/high).
Next action: second pass over RT native code (RtEngine.h record taps, hardware insert Dsp.h), mix-template store, CLAP host, surround/multiband/modulation; then write one combined fix task for findings 1-4.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Agents: claude
Id: REVIEW-1.6.12
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-strip-core; R12b-formats; R12a-G3-CLAP
Owns: planning/reports/REVIEW-1.6.12.md only (fixes via follow-up queue files)
Must-not-touch: src/; native/; planning/queue*
Patent: none known
Tests: review commits since prior release; security first
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Security-first REVIEW of 1.6.12 commits vs task files; small fixes inline; follow-ups for the rest.

## Checkpoints
1. Diff review vs Owns/security. Done when report lists findings with severity.
2. Critical/high either fixed or follow-up queued before QA.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

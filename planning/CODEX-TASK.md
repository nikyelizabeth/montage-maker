## STATE (updated 2026-11-17T18:35:00Z by cursor)
Last commit: 70905e08f (about to commit prep finish)
Done: NSIS silent install to %TEMP% OK; vault hash match; vault dark without MM_KEY_VAULT (0 new processes); uninstall OK; HANDOFF/CHECKLIST/report/RELEASE notes refreshed; typecheck clean; Status done pending commit.
Next action: Commit docs/reports/task/log; append CODEX-LOG; stop.
Failing: none
Files in progress (uncommitted): docs/HANDOFF.md; docs/CHECKLIST.md; planning/reports/prep-1.6.12.md; planning/reports/RELEASE-1.6.12.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: prep-1.6.12
Release: 1.6.12
Lane: A
Size: small
Depends: QA-1.6.12; REVIEW-1.6.12-full; QA-1.6.12-followup; FIX-QA-1.6.12; FIX-1.6.12-rt-graph-reclaim; FIX-QA-1.6.12-nightly-baselines
Owns: docs/HANDOFF.md; docs/CHECKLIST.md; planning/reports/prep-1.6.12.md; release notes artifacts under planning/reports/
Must-not-touch: src/; native/; publishing
Patent: none known
Tests: docs consistency; QA Result done
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Prep 1.6.12 for runner release-auto.

## Checkpoints
1. HANDOFF/CHECKLIST + notes refreshed. Done when report lists sha and QA Id.
2. No unresolved critical/high. Done when checklist confirms.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager note 2026-11-17 07:18
QA-1.6.12 verified the key vault in the electron-builder dir package (dist/win-unpacked), not in the NSIS installer. During prep,
after building the NSIS installer, install it to a temporary test location on desktop 2/3/4 (never over the owner's install, never
touching real profiles/keys), check resources/vault/mm-vault.exe + .sha256 match and the vault stays dark without MM_KEY_VAULT=1,
then uninstall the test copy. Record the result in the prep report.

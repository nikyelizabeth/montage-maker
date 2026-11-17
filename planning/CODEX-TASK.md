## STATE (updated 2026-11-16 by claude-opus)
Last commit: (this commit) cp1 cdMaster model + BIN/CUE/PQ/MD5 writer + verifier
Done: cp1 — src/shared/music/cdMaster.ts (layout, Red Book checks, CUE/PQ), src/main/ddpCdImage.ts (writeCdImage, verifyCdImage), test/ddpCdImage.test.ts 9/9, typecheck clean. DDP 2.0 folder writer deferred (spec licence) -> DEFERRED-FEATURES row.
Next action: cp2 help page docs/help/music/cd-master.md + COVERAGE + offline help, report, log, full npm test + build, final commit.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-cd-ddp-mastering
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-formats; R12b-targets-sources
Owns: src/shared/**/cd*, src/shared/**/ddp*, src/main/**/ddp*, test/**/ddp*, docs/help/music/**/cd*, planning/reports/R12b-cd-ddp-mastering.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; DVD logo; paid DCI claims
Patent: none known (Audio CD clear per checklist)
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
CD/DDP mastering export (album sequencing + DDP writer). Licence-free path only.

## Checkpoints
1. Album sequencing model + DDP/CD image fixtures. Done when tests PASS.
2. Help + COVERAGE. Done when docs honest about unverified platforms.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

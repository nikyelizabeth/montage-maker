## STATE (updated 2026-11-16 by claude-opus)
Last commit: cp2 final (dialog, IPC, command, help, harness, report)
Done: cp1 IMAPI2 burn path (767acb41d); cp2 Audio CD dialog + IPC + help + harness passAll; full npm test 5606/5597/0 fail/9 skip, build ok. Real-disc burn UNTESTED (no drive; owner-attended later)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-burn-audio-cd
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-cd-ddp-mastering
Owns: src/main/**/burn*, src/renderer/**/music/**/burn*, test/**/burn*, docs/help/music/**/burn*, planning/reports/R12b-burn-audio-cd.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; changing device firmware; non-opt-in real-disc burns in npm test
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; real-disc only with MM_REAL_DISC_TESTS=1 owner-attended
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Audio CD burn via Windows IMAPI2; mastering workspace dialog.

Hardware: optical drive + owner presence for real-disc; never default-on.

## Checkpoints
1. IMAPI2 audio burn path + unit/simulated tests. Done when simulated PASS.
2. Owner-attended real-disc opt-in. Done when report quotes MM_REAL_DISC_TESTS run or marks untested.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

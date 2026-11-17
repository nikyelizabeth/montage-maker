## STATE (updated 2026-11-16 by claude-opus)
Last commit: cp1 IMAPI2 burn path (src/main/burnAudioCd.ts, test/burnAudioCd.test.ts, npm run test:imapi2)
Done: cp1 burn path: plan from verified BIN/CUE, PowerShell+IMAPI2 raw DAO script (RangeStream IStream, blank media only), runner with progress/cancel-before-writing; burnAudioCd 6/6 + opt-in real IMAPI2 image build 7/7 (leadout 1237 = plan; no drive on this machine)
Next action: dialog: src/main/burnAudioCdIpc.ts (music:cd:* handlers, refuse protected), preload cd api, renderer src/renderer/src/components/music/burnAudioCdDialog.tsx + menu/command; help docs/help/music/burn-audio-cd.md; harness shots; full npm test + build; report
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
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

## STATE (updated 2026-11-16 by claude-opus)
Last commit: 53acbdcb3 cp1 (final report commit follows)
Done: cp1 layout registry (LCR/5.1/7.1/7.1.4 rings), gain law, normalised automation params, parse; cp2 stereo gate (planSpatialProcessing) proven by test. 13/13 test/surroundPan.test.ts, typecheck clean, full npm test 5541/5533/0 fail/8 skip. Report planning/reports/R12b-surround-pan.md (Result: partial).
Next action: none in this task; remaining work is planning/queue/3713c1-R12b-surround-pan-wire.md.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-surround-pan
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-core; R12b-ME4-bus-os
Owns: native/audio-service/**/surround*, native/audio-service/**/pan*, src/renderer/**/music/**/surround*, src/shared/**/surround*, test/**/surround*, docs/help/music/**/surround*, planning/reports/R12b-surround-pan.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; Atmos/Dolby/trademark layout names in UI/help
Patent: none known (HOA/Ambisonics clear per checklist; no Atmos brand)
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Surround panner DSP/UI + layouts registry. Stereo projects load with no spatial processing. Generic layout names only (no Atmos/Dolby).

## Checkpoints
1. Layout registry + panner automation. Done when unit tests PASS.
2. UI + help; stereo path untouched. Done when tests prove stereo projects skip spatial processing.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

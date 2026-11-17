## STATE (updated 2026-11-16 by claude-opus)
Last commit: (this commit) R12b-resampling cp1 model + rate path
Done: recordRouting.ts (sources, feedback rule, picker rows, exact rate conversion); takes at another device rate are added; startRecording sends device samples; help + offline help; report planning/reports/R12b-resampling.md; full npm test 5668 pass/0 fail, build ok
Next action: none in this task (partial); remainder in planning/queue/3715bb-R12b-resampling-b.md
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-resampling
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-strip-core
Owns: native/audio-service/**/record* (bus/track/master sources), src/shared/music/**/routing*, src/renderer/**/music/**/input*, test/**/resampling*, docs/help/music/**/record*, planning/reports/R12b-resampling.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Record from bus/track/master with licence-clean resampling when rates differ.

Hardware: Scarlett Solo 3rd gen recommended for real input; QUIET soaks.

## Checkpoints
1. Routing model + native record sources. Done when fixtures PASS.
2. Input picker UI + help. Done when shots+tests.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

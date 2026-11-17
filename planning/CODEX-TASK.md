## STATE (updated 2026-11-16T20:30 by claude-opus)
Last commit: this commit (1.6.12 mix: R12b-monitoring ...)
Done: cp1 speaker stage (map/trim/delay/bass management, protocol 37, UI, harness PASS); cp2 help Speaker setup + Downmix rules, COVERAGE, offline help; full npm test 5564/5556/0 fail/8 skip, test:native 128/126/0/2, test:rt ALL PASSED
Next action: none (task done); follow-up planning/queue/3713d1-R12b-monitoring-soak.md
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-monitoring
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-ME4-bus-os
Owns: native/audio-service/**/monitor*, src/renderer/**/music/**/monitor*, test/**/monitor*, docs/help/music/**/monitor*, planning/reports/R12b-monitoring.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Monitor section: speaker map/trim/delay/bass management; originals preserved; downmix rules documented.

Hardware: Scarlett Solo 3rd gen optional for real-device monitor path; QUIET for soaks.

## Checkpoints
1. Monitor section DSP+UI. Done when tests PASS; originals preserved.
2. Help documents downmix rules. Done when COVERAGE updated.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

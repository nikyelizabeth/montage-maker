## STATE (updated 2026-11-15 by claude-opus)
Last commit: (cp2 commit) 1.6.12 mix: R12b-ME4-bus-os cp2 oversampling cascade 1x-8x + PDC latency (cp1 = 858ac610c)
Done: cp1 (busFormat.ts), cp2 (Oversample.h, saturation 8x, latency reported == measured 0/43/50/53)
Next action: none in this task; compressor/limiter oversampling continues in planning/queue/3713b1-R12b-ME4-oversample-dynamics.md
Failing: test:native CLAP editor-window geometry check (clap_host_test.cpp:399), not related to this change (plugin host does not compile Dsp.h)
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-ME4-bus-os
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-core
Owns: native/audio-service/**/bus*, native/audio-service/**/oversample*, src/shared/**/busFormat*, test/**/bus*, docs/help/music/**/bus*, planning/reports/R12b-ME4-bus-os.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
ME-4 bus format graph + oversampling for nonlinear processors; PDC latency reported accurately.

## Checkpoints
1. Bus format + up/down-mix rules documented+tested. Done when fixtures PASS.
2. Oversampling + PDC latency. Done when reported latency matches measurement.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## STATE (updated 2026-11-16 by claude-opus)
Last commit: R12b-hardware-inserts cp2 (this commit; cp1 = 8485695b3)
Done: TASK DONE. cp2 editor (fx/insertHardware.ts + HardwareParams: Send to / Return from pickers, Round trip + Ping one undo step, warnings, route change clears round trip), offered in + Insert, help music/hardware-insert.md (+effects, README, COVERAGE, offline help), harness r12b-hardware-inserts passAll 12/12 (3 themes + ping shot), full npm test pass, report planning/reports/R12b-hardware-inserts.md. cp1 native hardware insert type 17 (Dsp.h FxType::Hardware, mmdsp::HwIo, engine hardwareIo(), Main per-chunk device view + send add + measureRoundTrip outputChannel, protocol 38); PDC reports the measured round trip (rt fixture `mm-rt-test hwinsert` ALL PASSED at 0/1/3 workers, service getPdc totalSamples 777); TS type `hardware` (dark in + Insert menu: OFFERED_INSERT_TYPES), protocol 38 field-level, DeviceController.pingHardwareInsert + IPC audio:pingHardwareInsert + preload; realtimeBounce reads the type's round trip.
Next action: none (owner checks in the report: real outboard ping on the Scarlett, RT soak with a hardware insert; polish: device channel names in the pickers).
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-hardware-inserts
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-strip-core
Owns: native/audio-service/**/insert* (hardware type), src/renderer/**/music/**/insert*, test/**/hardwareInsert*, docs/help/music/**/hardware-insert*, planning/reports/R12b-hardware-inserts.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; changing Focusrite Control / device settings
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; ping latency measurement
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Hardware insert type: send output pair + return input pair with ping/latency→PDC.

Hardware: Scarlett Solo 3rd gen + owner presence; never change device settings; QUIET for latency soaks.

## Checkpoints
1. Native hardware insert + latency ping. Done when PDC reports measured latency.
2. Insert editor UI + help. Done when harness PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager note 2026-11-16 22:42 (overrides "Hardware" above for this run)
The owner may have unplugged the Scarlett and is not attending. Do NOT run any real-device ping / latency / loopback measurement
or soak in this run. Finish the feature with the emulated loopback fixture (rt_test) and unit tests only. Write a follow-up task
file planning/queue-hold/3715c1-HW-hardware-inserts-ping-owner-attended.md (Status: queued, owner-attended, needs the Scarlett
and a loopback cable) describing the real ping measurement to run later. Report the real measurement as "deferred, owner-attended".

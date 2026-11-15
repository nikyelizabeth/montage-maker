## STATE (updated 2026-11-15T13:30Z by claude-opus)
Last commit: cp3b (help, harness mixer-vca passAll 1366x768 + 1440x900, docked layout) on top of 4705dc97a
Done: cp1 4cc4304ea, cp2 08519b080, cp3a 4705dc97a, cp3b (final commit). Full npm test 5374/5366 pass/0 fail/8 skip, build ok.
Next action: none (task done); follow-ups planning/queue/3712c1-UIREVIEW-R12b-G4-VCA-macros.md and 3712ca-R12b-G4-VCA-macros-finish.md
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: 4cc4304ea, 08519b080, 4705dc97a, cp3b commit (see git log)
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-G4-VCA-macros
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-strip-core
Owns: src/shared/**/vca*, src/shared/**/macro*, native/audio-service/**/vca*, src/renderer/**/music/**/mixer*, test/**/vca*, docs/help/music/**/vca*, planning/reports/R12b-G4-VCA-macros.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
G-4: VCA groups (relative level/mute, no summing, VCA automation); macros; group attributes + nested groups; spill/flip.

## Checkpoints
1. VCA data model + automation without summing. Done when unit tests prove relative control + undo.
2. Macros + group attributes + nested groups. Done when fixtures PASS.
3. Spill/flip UI + help. Done when harness shots; no competitor visual copy.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

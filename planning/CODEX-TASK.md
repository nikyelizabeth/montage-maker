## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) R14-modulation-video cp1
Done: cp1 src/shared/music/visualModulation.ts (bindings modulator -> layer picture setting, validation, prepareVisualModulation(section,fps,sync).at(frame) on the transport clock) + test/modulationVideo.test.ts 9/9; typecheck clean; MAP regenerated
Next action: follow-up R14-modulation-video-b (in planning/reports/R14-modulation-video.md): setVisualModulation command, preview+export apply with parity test, UI behind Labs, help+shots+COVERAGE
Failing: none known
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-modulation-video
Release: 1.6.16
Lane: A
Size: medium
Depends: R12b-EP2-modulation; R13-transport
Owns: src/shared/**/visualMod*, src/renderer/**/combined/**/modulat*, test/**/modulationVideo*, docs/help/**/modulation*, planning/reports/R14-modulation-video.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL without owner review
Patent: none known
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; test:native if native touched
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Music-driven visual modulation using EP-2 modulators + Combined transport clock.

## Checkpoints
1. Bind modulators to visual params. Done when unit tests PASS.
2. Help+shots. Done when COVERAGE updated.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns; reuse shared registries/tokens.
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL without owner review; no trademark product names in UI/help.
- Patent: build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots.
- Commit after tests with "<release> <area>: <Id> ... (<Agent>)".

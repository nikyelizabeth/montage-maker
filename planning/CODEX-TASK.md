## STATE (updated 2026-11-17 by claude-opus)
Last commit: (cp1 commit pending)
Done: cp1 transport contract (src/shared/music/transportContract.ts, test/transportContract.test.ts 7/7, spec section 2a)
Next action: cp2 drift correction (src/shared/music/transportDrift.ts + fixtures test/fixtures/transportDrift.json + test/transportDrift.test.ts + spec)
Failing: none
Files in progress (uncommitted): none after cp1 commit

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R13-transport
Release: 1.6.15
Lane: A
Size: large
Depends: R13-combined-model
Owns: native/audio-service/**/transport*, src/shared/**/transport*, src/shared/**/time*, test/**/transport*, docs/spec/**/timing*, planning/reports/R13-transport.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; audio thread waiting on renderer
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; drift fixtures
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
AV transport contract with audio as master clock; drift correction documented+tested.

## Checkpoints
1. Transport contract + sample/beat/frame conversions. Done when unit tests PASS.
2. Drift correction + help. Done when fixtures quote tolerances.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

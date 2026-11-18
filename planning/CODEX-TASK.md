## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) R14-transpose engine + help + COVERAGE
Done: cp1 engine (src/shared/music/transpose.ts; test/transpose.test.ts 7/7); cp2 help docs/help/music/transpose.md + COVERAGE row. UI not mounted (outside Owns).
Next action: Manager files follow-up R14-transpose-b (text in planning/reports/R14-transpose.md) to mount the Transpose controls.
Failing: full npm test 1 fail = pre-existing stray src/renderer/src/musicVideo/ ratchet (not this task).
Files in progress (uncommitted): none (COVERAGE.md R14-anchor line of another agent left unstaged in the working tree).

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R14-transpose
Release: 1.6.16
Lane: A
Size: medium
Depends: none
Owns: native/audio-service/**/transpose*, native/audio-service/**/pitch* (monophonic), src/shared/**/transpose*, src/renderer/**/music/**/transpose*, test/**/transpose*, docs/help/music/**/transpose*, planning/reports/R14-transpose.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL without owner review; polyphonic note editing inside chords
Patent: pitch correction = monophonic only (PATENT-CHECKLIST §A); no polyphonic chord note editing
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; test:native if native touched
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Transpose/key change for MIDI + optional monophonic audio pitch. Polyphonic chord editing deferred.

## Checkpoints
1. MIDI transpose + monophonic audio pitch path. Done when fixtures PASS; polyphonic path absent/disabled.
2. Help documents monophonic limit. Done when COVERAGE updated.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns; reuse shared registries/tokens.
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL without owner review; no trademark product names in UI/help.
- Patent: build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots.
- Commit after tests with "<release> <area>: <Id> ... (<Agent>)".

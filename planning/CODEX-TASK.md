## STATE (updated 2026-11-18 by claude-opus, autocheck run 3)
Last commit: (this commit) R14-transpose autocheck run 3 note (engine+help in 11b13a7; run-2 note fe73aa4). Unchanged: same 3 musicVideo FAIL lines.
Done: cp1 engine (src/shared/music/transpose.ts; test/transpose.test.ts 7/7); cp2 help docs/help/music/transpose.md + COVERAGE row. UI not mounted (outside Owns). Autocheck re-run: lint:boundaries FAIL is only the stray staged-uncommitted src/renderer/src/musicVideo/ files (not committed anywhere; outside Owns).
Next action: Manager: unstage+delete src/renderer/src/musicVideo/*, then set Status done and file R14-transpose-b (text in planning/reports/R14-transpose.md). Re-running agents cannot fix this.
Failing: lint:boundaries + full npm test ratchet, both only from stray src/renderer/src/musicVideo/ (not this task).
Files in progress (uncommitted): none (COVERAGE.md R14-anchor line of another agent left unstaged in the working tree).

# Task
Status: ready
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


## Runner automatic check FAILED (2026-11-18T01:06:03)
After commit(s) 390d889..11b13a7: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-010557.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T01:07:04)
After commit(s) 11b13a7..fe73aa4: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-010659.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.


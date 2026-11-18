## STATE (updated 2026-11-18 by claude-opus — task DONE after the manager removed the stray folder)
Last commit: closing commit (report, log, this STATE) after dfdc7ac74
Result: DONE 2026-11-18 by claude-opus — stray folder gone (manager moved it); `npm run lint:boundaries` exit 0 (WARN only, "ratchet ok"); full `npm test`: tests 5956, pass 5945, fail 0, cancelled 1 (renderAudioSealedLossy 60 s timeout under load; re-run alone pass 1/1 in 6.3 s), skipped 10.
Done: cp1 CM-1/2/7 wired to the Combined model (store/musicVideo/cmWave1.ts + assistState.ts, components/musicVideo/MusicVideoAssists.tsx), CM-8 drawer verified (pre-existing); cmWave1 6/6, help+offline 15/15, typecheck clean, build ok, harness r13-cm-wave1 13/13 (Mirage + Light shots). cp2 fidelity table vs CombinedV5 in planning/reports/R13-CM-wave1.md. Full npm test 2026-11-18: 5901 tests, 5890 pass, 1 fail, 10 skip (the fail = stray folder below). docs:map regenerated.
Next action: none (Status done). Follow-up wave1b text is in the report (queue is Must-not-touch).
Failing: none.
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R13-CM-wave1
Release: 1.6.15
Lane: A
Size: large
Depends: R13-transport
Overlap-ok: yes (manager 2026-11-18 06:53; lane B is tests-only; additive-only)
Owns: src/renderer/**/combined/**, src/renderer/**/musicVideo/**, src/shared/**/mixerDrawer*, test/**/cmWave1*, docs/help/**/music-video*, planning/reports/R13-CM-wave1.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; qa:ui for touched pages
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Music Video studio CM wave1 (CM-1/2/7/8) + shared mixer drawer.

## Checkpoints
1. Wave1 surfaces wired to Combined model. Done when tests+shots.
2. Fidelity table vs boards. Done when report lists diffs.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.


## Runner automatic check FAILED (2026-11-18T00:03:39)
After commit(s) 1dc375c..5587523: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-000313.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:09:46)
After commit(s) 5587523..dbff8ca: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-000940.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner 2026-11-18T00:16:17: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager note 2026-11-18 06:03
The stray src/renderer/src/musicVideo/ folder was moved out (planning/_to_delete/stray-musicVideo-0218) and unstaged by
FIX-unstage-stray-musicVideo. Re-run lint:boundaries + full npm test; if green, set this task Result: done and stop.

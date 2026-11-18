## STATE (updated 2026-11-18 by claude-opus, run 7)
Last commit: this commit (cp1a CM-4)
Done: wave1 dependency done (1cdf741e5). cp1a CM-4 hits lane + Zoom/Flash/Swell hit effects (store/musicVideo/cmWave2.ts + hitState.ts, components/musicVideo/MusicVideoHits.tsx), test/cmWave2 4/4, harness r13-cm-wave2 7/7, help section + shot + COVERAGE/README/OFFLINE-INDEX, offline help + MAP regenerated
Next action: CM-3 multicam takes (envelope cross-correlation sync via preview.waveform peaks, angles = clip alternates, beat-snapped switching) — see report "Next"; CM-5/CM-6 need project-format/compositor/export work outside Owns (senior-engineer design) — manager to split them
Failing: none (full npm test not yet run; run once before the task's last commit)
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R13-CM-wave2
Release: 1.6.15
Lane: A
Size: large
Depends: R13-CM-wave1
Overlap-ok: yes (manager 2026-11-18 06:53; lane B is tests-only; additive-only)
Owns: src/renderer/**/combined/**, src/renderer/**/musicVideo/**, test/**/cmWave2*, docs/help/**/music-video*, planning/reports/R13-CM-wave2.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Music Video CM-3..6 features after wave1.

## Checkpoints
1. CM-3..6 implemented behind unfinished labels if needed. Done when tests PASS.
2. Help+shots+COVERAGE.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.


## Runner automatic check FAILED (2026-11-18T00:39:58)
After commit(s) e5734ab..4e82a0e: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-003952.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:40:57)
After commit(s) 4e82a0e..4e86fb4: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-004052.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:41:48)
After commit(s) 4e86fb4..42a8a64: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-004142.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:42:36)
After commit(s) 42a8a64..888039b: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-004230.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner automatic check FAILED (2026-11-18T00:43:28)
After commit(s) 888039b..43e707d: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261118-004323.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.



## Runner 2026-11-18T00:44:12: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


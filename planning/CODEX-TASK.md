## STATE (updated 2026-11-17T21:40 by claude-opus)
Last commit: (this commit) final; before it 3910546a2
Done: all checkpoints. cp1 monitor during record: harness r13-record-video-monitor 10/10 (picture follows the take in Music Video, max frame gap 8.6 ms). cp2 lifecycle: Music -> Music Video -> Video -> Music during a take keeps recording, take added on Stop; header REC badge from every studio; Music Video scrub never locates during a take. Help section + shot, COVERAGE, offline help, report planning/reports/R13-record-video-monitor.md. Full npm test 5895/5885/0 fail/10 skip; build ok; typecheck clean.
Next action: none (task done). Follow-up for manager: main-side locate guard during a take (see report).
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R13-record-video-monitor
Release: 1.6.15
Lane: A
Size: medium
Depends: R13-transport
Owns: src/renderer/**/monitor*, src/main/**/record* (monitor hooks only), test/**/recordVideoMonitor*, docs/help/**/record*, planning/reports/R13-record-video-monitor.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; libobs; GPL capture stacks without owner review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Video monitor while recording; workspace lifecycle never stops record.

## Checkpoints
1. Monitor during record. Done when harness proves non-blocking.
2. Lifecycle hooks. Done when switch-workspace test PASS.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

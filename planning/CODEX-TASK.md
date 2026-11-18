## STATE (updated 2026-11-17T21:00 by claude-opus)
Last commit: (this commit) cp1+cp2 code
Done: store/monitorRecord.ts (window-level recorder status that survives a workspace switch; started in App), header REC indicator (components/music/MonitorRecordIndicator.tsx in Header.tsx), combinedPlayheadLink.videoSeekedLinked guard (no locate during a take; picture still scrubs). test/recordVideoMonitor.test.ts 5/5; combinedPlayheadLink + previewFollowTransport still pass; typecheck clean.
Next action: harness check (record on null device in Music Video, switch workspaces, indicator + preview follows + take added), help page docs/help/music/record-video-monitor.md, report, full npm test + build, final commit.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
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

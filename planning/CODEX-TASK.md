## STATE (updated 2026-11-16T18:10 by claude-opus)
Last commit: (this commit) R12b-loop-record-polish cp2 (cp1 = 84a9b85db)
Done: TASK DONE. cp2 - "Use picks" Whole take / Loop range / Punch range (comping.ts pickRangeFor, takePickRange.tsx, small mount in ArrangementLanes TakeLanesPanel); harness r12b-loop-record-polish pass (range pick, Ctrl Z x2, Ctrl Y); help music/loop-record.md + README + COVERAGE + offline help; report planning/reports/R12b-loop-record-polish.md. cp1 - recordingCommands (src/shared/music/recordedTakes.ts): a track with a take lane collects every recording (single passes too) in that lane; a track with a comp gets the newest take painted into the comp (same Record batch = one undo); take cap 4096 -> clip only + reason. Native RecEngine loop/punch path unchanged (already one take per pass). test/loopRecordTakes.test.ts 5/5.
Next action: none (task done; runner picks the next task)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-loop-record-polish
Release: 1.6.12
Lane: A
Size: medium
Depends: DAW-E10
Owns: src/shared/music/**/punch*, src/shared/music/**/recordedTakes*, src/shared/music/**/comping*, native/audio-service/**/record*, src/renderer/**/music/**/take*, test/**/loopRecord*, docs/help/music/**/loop-record*, planning/reports/R12b-loop-record-polish.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; Final Cut audition containers
Patent: alternates = take lanes + comping (patent-safe form)
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Loop/punch record polish: take lanes + comping (DAW-style; no FCP audition containers).

## Checkpoints
1. Punch/loop take model + native record path. Done when unit+native tests PASS.
2. Take lane UI + help+shots. Done when harness proves comping undo.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

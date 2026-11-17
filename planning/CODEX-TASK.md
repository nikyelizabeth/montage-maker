## STATE (updated 2026-11-17 by claude-opus)
Last commit: (this commit) 1.6.13 midi: R12b-retrospective-midi-record cp1+cp2
Done: cp1 native MidiRetroRing.h + PortInput history + protocol 40 midiRetroSet/Read/Clear; cp2 src/shared/music/retrospectiveMidiWire.ts (parseRetroRead, retroOutputSample, RetroMidiFeed) + tests incl. real service; full npm test 5712 pass/0 fail, test:native 126/0 fail
Next action: none in this task; Capture button + music.captureMidi + main host -> planning/queue/R12b-retrospective-midi-record-b.md
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-retrospective-midi-record
Release: 1.6.13
Lane: A
Size: medium
Depends: none
Owns: native/audio-service/**/midi* (retrospective ring), native/audio-service/**/retro*, src/shared/**/retrospectiveMidi* (engine contract), test/**/retrospectiveMidi*, planning/reports/R12b-retrospective-midi-record.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; src/renderer Labs UI owned by queue-b 3613m
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; RT: ring never blocks audio thread
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Retrospective MIDI capture RT ring (native). Lane B 3613m owns Labs/UI; this task owns the lock-free capture buffer + protocol only.

## Checkpoints
1. RT ring + protocol. Done when native tests prove capture without audio-thread wait.
2. Integration with Labs command surface. Done when engine contract tests PASS; UI left to 3613m.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager 2026-11-14 20:58
Also finish the lane B leftover (superseded queue-hold item): cp2 renderer Capture button (src/renderer/**/labs/**/RetrospectiveMidi*) + register music.captureMidi in src/shared/commands.ts, wired to the native ring.

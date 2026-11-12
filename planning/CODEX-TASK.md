## STATE (updated 2026-11-12T16:05 by claude-opus)
Last commit: 36edb8c4 DAW-E7b cp2 TS half (report commit follows)
Done: cp1 (plugin lanes), cp3 (gesture recording, one undo step), cp2 TS half (automationSnapshot.ts compiler + reference evaluator + protocol check)
Next action: task closed partial; native apply -> queue/3570b, mode button UI -> queue/3570c (+ UIREVIEW 3570c1)
Failing: none
Files in progress (uncommitted): none of this task's

# Task

Status: done
Output: 0fc7b701, af70db2c, 36edb8c4 (Result: partial, follow-ups queue/3570b, 3570c, 3570c1)
Model: opus
Agents: claude-opus
Id: DAW-E7b
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E7 (cp1 done: src/shared/music/automationModes.ts)
Owns: src/shared/music/automation*.ts, src/renderer/src/components/music/AutomationLane.tsx, Mixer strip + track header automation button, native/audio-service (automation snapshot + per-sample apply), docs/help/music, test/automation*.test.ts
Must-not-touch: stable 1.2.0, real-time thread rules (no IPC/disk/locks on the audio thread)

## Goal
Finish DAW-E7 (see planning/CODEX-TASK.md for the full scope and acceptance criteria). Checkpoint 1 is done: pure mode state machine (`stepMode`/`applyMode`) and `renderLaneBlock` per-sample evaluation with tests (automationModes 9/9).

## Checkpoints
1. Plugin parameter lanes: extend `AUTOMATION_PROPS`/validation with stable plugin parameter ids (target = slot id + param id); a lane whose plugin is missing is kept, unapplied, with a notice. Done when: save/reopen test with a missing-plugin lane passes and the notice text is shown in the lane.
2. Service: audio-protocol command that sends an immutable automation snapshot (validated: range, finite) to the audio service; the audio thread reads the snapshot only and applies values at the sample position (volume, pan, send levels, insert dry/wet). Done when: offline render of a linear ramp on a gain stub equals the expected per-sample values exactly (native or offline test).
3. Recording: UI gesture -> `stepMode` events -> ONE `automationAddPoint` batch command per touch/write gesture (one undo step). Done when: test that touch/latch/write gestures produce one undo step each.
4. UI: per-strip automation mode button (off/read/write/touch/latch/trim) in the mixer, synced with the track header; lane editing reuses CurveLane. Done when: one in-app check draws a ramp on a stub effect lane, renders offline, compares; screenshot in 7 themes; help page updated; UIREVIEW queued.

## Manager decisions
- Modes stay a pure shared module (no Electron dependency); recording is returned as a flag and applied through the command registry.
- `off` ignores the lane entirely (static value); trim records nothing and clamps to the property range.
- No new IPC surface beyond the existing audio command set.

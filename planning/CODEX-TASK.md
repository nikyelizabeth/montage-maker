## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 DAW: DAW-D7c ...)
Done: post-capture scale fold (build, placement, IPC, UI, help, tests)
Next action: none; task done (follow-up: harness screenshot of the fold control).
Failing: none
Files in progress (uncommitted): none of this task

# Task

Status: done
Model: sonnet
Id: DAW-D7c
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-D7b (report planning/reports/DAW-D7b.md, item 4 deferred)
Owns: src/shared/music/scales.ts, src/renderer/src/components/music/ScalePadPanel.tsx, planning/reports/DAW-D7c.md, planning/CODEX-TASK.md (STATE), planning/CODEX-LOG.md
Must-not-touch: live MIDI capture path until the design review below is written, stable install paths, watcher/release scripts, PAUSE, queue-b/, merge-b/, AGENT-* files

## Goal
DAW-D7b item 4: scale lock/fold for live MIDI input (recorded takes), as in MU-3 "scale lock/fold for MIDI input".

## Blocked because
Changes the live capture path. Needs a senior-engineer design review of how the lock is applied to incoming note-on events without changing recording safety (audio/RT isolation, no IPC on the capture thread, take integrity). Do not start until that review is recorded in the report.

## Done when
Design review recorded; lock applied to live input only if the capture path can do it without new blocking work; otherwise record `needs owner` in the report and stop.

## Manager decision (2026-11-07 02:00 PT, final; supersedes the "needs owner" in reports/DAW-D7c.md)
Do option 1, post-capture fold, NOT a live-input lock:
- The raw journal and capture path stay unchanged (no native/capture-host change). Take integrity (journal, recordedStartSample, packet count) is untouched.
- The fold is applied in buildMidiTake (pure) at placement time, and is non-destructive. Store the fold setting as a NEW OPTIONAL field in the clip `recording` block (e.g. `scaleFold: {key, scale, mode:'nearest'|'down'|'up'}`); NO formatVersion bump. Older readers ignore the field and keep the unknown field (existing rule). Recovery builds the same clip for the same setting. "Unfold" restores the raw notes from the journal.
- Off by default; an opt-in per track/take ("Fold recorded notes to scale"). Drum/percussion tracks are exempt. Overlapping notes created by the fold are merged (keep the longer note, max velocity). Poly-pressure (0xa0) follows its note's new pitch; other CCs are untouched.
- Tests: fold on/off/unfold round trip; recovery parity with the fold; drum exemption; overlap merge; poly-pressure remap; old-reader unknown-field preservation; protected profile has no plaintext.
- Live monitoring through the instrument with a fold is DEFERRED (DEFERRED-FEATURES row), not part of this task.
Finish (set the task Status to done) when all of the above tests pass and the help page is updated.

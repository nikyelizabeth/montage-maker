# Task

Status: blocked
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

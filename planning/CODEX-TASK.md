## STATE (updated 2026-11-13 by Claude)
Last commit: (this commit) PROTO-adaptive-audio-scheduling (Claude)
Done: cp1 design doc, cp2 prototype + parity test, cp3 benchmark, cp4 report + GO + PLAN-1.8.7 section
Next action: none, task done
Failing: none
Files in progress (uncommitted): none of mine (planning/* runner edits are pre-existing)

# Task

Status: done
Model: sonnet
Id: PROTO-adaptive-audio-scheduling
Release: planning
Lane: A
Size: medium
Depends: DAW-E6
Owns: docs/spec (new design doc), native/audio-service bench prototype behind a disabled flag, planning/reports
Must-not-touch: shipping defaults (feature stays disabled), native/third_party

## Goal
AE-2 Adaptive Audio Scheduling from planning/roadmap/ADDENDUM-AUDIO-ENGINE-2026-11-07.txt: design + benchmark prototype, go/no-go before 1.8.7.

## Checkpoints
1. Design doc docs/spec/<date>-adaptive-audio-scheduling.md: path classification rules, switch-to-realtime triggers, sync/mixing of both paths, PDC interplay, interaction with plugin host modes (AE-1), failure modes. Done when: doc covers each item.
2. Disabled-flag native prototype: pre-process playback-only tracks ahead in larger blocks, mix with the real-time path. Done when: render-parity test shows sample-identical output vs real-time-only for a fixture project.
3. Benchmark: heavy fixture project, dropouts and CPU headroom with/without; switch latency when arming a track. Done when: numbers in report.
4. Go/no-go recommendation in planning/reports/PROTO-adaptive-audio-scheduling.md; if go, append an implementation section to planning/queue/5080-PLAN-1.8.7.md. Status: done.

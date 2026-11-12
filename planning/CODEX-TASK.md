## STATE (updated 2026-11-12 by claude-opus)
Last commit: a0a9199d DAW-E6c cp1 (cp2 commit follows)
Done: cp1 (native per-node/per-core timing + getPerf protocol 18, overhead +0.43 % / +2.75 % with 3 workers, 0 when off), cp3 classifier + store log, cp2 (main PerfPoller audio:perf/audio:perf:watch, Tools > Performance… panel, perfPanel jsdom 3/3)
Next action: cp4 in-app harness shot of the panel (1-2 themes min, all 7 per all-themes rule), help page docs/help/music/performance.md, report planning/reports/DAW-E6c.md, UIREVIEW queue file 3565?1, full npm test + build, Status done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E6c
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E6
Owns: native/audio-service (per-node timing stats), src/main, src/renderer (performance panel), test/, docs/help
Must-not-touch: native/third_party

## Goal
EP-4 in planning/roadmap/ADDENDUM-ENGINE-PRIORITIES-2026-11-07.txt: performance panel and dropout diagnostics.

## Checkpoints
1. Service collects lock-free per-track/bus/plugin processing time and per-worker load (EP-1), sent at low rate; negligible overhead (measured) and none when the panel is closed beyond counters. Done when: overhead number in report.
2. Panel: CPU per track/plugin/bus, core load, buffer/rate, xrun count; sort by cost. Done when: renderer tests.
3. Dropout log: each xrun with time, transport position and likely culprit (node over budget, disk, buffer too small, plugin host late/bypassed); suggestions (raise buffer, freeze track, change isolation mode). Done when: tests with synthetic overload fixtures attribute the right culprit.
4. Help page; report planning/reports/DAW-E6c.md, Status: done.

ADDENDUM-MIXER-UX-2026-11-07 (owner 01:41 PT): show per-strip latency (ms/samples from PDC) in the mixer strip and in this panel.

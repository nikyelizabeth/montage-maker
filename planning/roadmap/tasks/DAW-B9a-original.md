# Task

Status: blocked
Model: haiku
Id: DAW-B9a-registry-transport

## Goal
B9 part a: registry kinds (arrangement, musicMixer, new transport), builtin-music-studio preset windows filled, transport window content (reuse TransportBar), docked and detached.

Original scope and acceptance: planning/roadmap/tasks/DAW-B9-original.md; blocked report with the reuse list: planning/reports/DAW-B9-music-studio-workspace.md (read both). Planner decisions (2026-11-04 18:50): (1) use the reserved docking-registry ids from src/shared/workspace.ts FUTURE_KINDS: `arrangement` and `musicMixer` (not mixerLite), and add `transport` as a new kind; enable each kind together with its ViewApp content, never an empty window. (2) "task 3250" = DAW-B4 timebases (commit e8aa132); snapping uses src/shared/music/timebase.ts if it has a snap helper, otherwise add a small pure snap module there (bar, beat, 1/8, 1/16, off) with tests. Everything behind musicStudio (dev override for in-app checks). Reuse TransportBar, ArrangementLanes, Strip, InspectorShell, waveform.ts, shortcuts scopeActive. Commit finished work on develop ("DAW 1.6.5: <Id> ..."); report partial honestly.

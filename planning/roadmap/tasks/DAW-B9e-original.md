# Task

Status: blocked
Model: sonnet
Id: DAW-B9e-checks

## Goal
B9 part e: tests and in-app checks from the original acceptance: responsive at 1280x720, 1920x1080 and DPR 1.5, docked (detached music windows are 1.6.6), workspace switching never discards work, screenshots; fix small defects found, write follow-ups for larger ones.

Original scope and acceptance: planning/roadmap/tasks/DAW-B9-original.md; blocked report with the reuse list: planning/reports/DAW-B9-music-studio-workspace.md (read both). Planner decisions (2026-11-04 18:50): (1) use the reserved docking-registry ids from src/shared/workspace.ts FUTURE_KINDS: `arrangement` and `musicMixer` (not mixerLite), and add `transport` as a new kind; enable each kind together with its ViewApp content, never an empty window. (2) "task 3250" = DAW-B4 timebases (commit e8aa132); snapping uses src/shared/music/timebase.ts if it has a snap helper, otherwise add a small pure snap module there (bar, beat, 1/8, 1/16, off) with tests. Everything behind musicStudio (dev override for in-app checks). Reuse TransportBar, ArrangementLanes, Strip, InspectorShell, waveform.ts, shortcuts scopeActive. Commit finished work on develop ("DAW 1.6.5: <Id> ..."); report partial honestly.

Planner decision 2026-11-04 19:30 (replaces earlier B9 window decisions; see planning/reports/DAW-B9a-registry-transport.md): in 1.6.5 the Music Studio is DOCKED ONLY inside MusicWorkspace (transport, arrangement and mixer as docked areas of the main window). Do NOT enable new docking-registry kinds, pop-outs, view-window IPC or DELIVERY entries in 1.6.5 (no empty or dead windows). Detached music windows move to 1.6.6 (needs a narrow view-window IPC allowlist + DELIVERY for audio:transportState/audio:state with decoy/lock behaviour, a senior-engineer review, and registry entries in PANELS). The snap helper: DAW-B4 timebases is commit e8aa132; timebase.ts has no snap-to-grid helper, so add a small pure snap module in src/shared/music (bar, beat, 1/8, 1/16, off) with tests in B9b.

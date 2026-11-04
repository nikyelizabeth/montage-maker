# Editing performance targets (ED-PERF, 2026-11-04)

Measured with `node planning/app/checks/perf-edit-run.mjs <label>` (isolated data, after `npm run build`). Thresholds are soft warnings. The heavy project is built by `planning/app/checks/lib/heavy.mjs`: 100 scenes x 12 panels (1,200 clips of the tm 12 test videos, declared 1920x1080), 8 keyframed clips, 3 text layers, 1080p output, 30 fps, Advanced mode (Quick mode's timeline is read-only).

| Measure | Target | Before | After |
| --- | --- | --- | --- |
| Scrub-to-frame (seek until the exact frame is drawn), Full | p95 <= 100 ms | p50 96, p95 155-208 ms | p50 104, p95 166 ms |
| Playback over 10 s, Full | 0 dropped frames | 0 (rAF gaps > 50 ms) | 0 |
| Playback over 10 s, Auto | 0 dropped frames | 0 | 0 |
| Drag-trim step (represented by a frame-nudge of all 1,200 selected clips, worst case) | >= 30 steps/s | 81 ms (12/s) | 72 ms (14/s) |
| Undo / redo | <= 150 ms | 103 / 101 ms | 114 / 101 ms |
| Keyframe drag | not measured | | |

Machine: Intel Core i9-10900K (20 threads), 32 GB, 5120x1440 window, Windows 11.

Status: playback and undo/redo meet the targets. Scrub and the all-clips edit step miss them; the profile shows little main-thread work (the nudge is mostly Immer drafting, now cheaper through the indexed `locate`), so the wait is for 12 video elements to seek and decode the exact frame. A fix there (proxy GOP length, fewer simultaneous seeks) is a separate task.

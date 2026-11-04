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

PF-scrub-edit-speed re-measure (label `base`, 2026-11-04, same machine): scrub p50 108, p95 179 ms; edit step p50 59 ms (16.8/s); undo 110 / redo 100 ms; playback 0 dropped at Full and Auto. No code change was made: the remaining time is the browser seeking and decoding 12 video elements, and no safe renderer-side fix was found (skipping seeks would risk stale frames). **Known limitation for the 1.6.3 release notes:** on a 1,200-clip, 12-panel project, scrub-to-exact-frame p95 is ~180 ms (target 100) and a whole-timeline edit step is ~17/s (target 30; a single-clip edit is much cheaper). Carried to the 1.6.25 performance release (proxy GOP length, fewer simultaneous seeks, hold the previous frame while seeking).

Status: playback and undo/redo meet the targets. Scrub and the all-clips edit step miss them; the profile shows little main-thread work (the nudge is mostly Immer drafting, now cheaper through the indexed `locate`), so the wait is for 12 video elements to seek and decode the exact frame. A fix there (proxy GOP length, fewer simultaneous seeks) is a separate task.

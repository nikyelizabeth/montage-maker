# Task

Status: queued
Model: sonnet
Agents: claude,cursor
Id: FIX-REACH-10-browser-send-to-project-review
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-10-browser-send-to-project
Owns: src/renderer/browser (Send to project toolbar/Media/Captures/Downloads UI only), planning/app/checks/reach-10-browser-send-to-project.mjs, planning/app/shots/reach-10-*, docs/help/browser, planning/reports/FIX-REACH-10-browser-send-to-project-review.md
Must-not-touch: src/main, preload, security paths, baselines

# Goal
Fix the differences in planning/reports/UIREVIEW-REACH-10-browser-send-to-project.md.

## Checkpoints
1. Harness shots (4 themes, 1366x768) of: page right-click menu with "Send to project…" open; Media box with a Library on and items selected showing "Send to project N"; Captures row Send; finished Downloads row Send. Done when the shots exist and the harness passes.
2. Give toolbar Send to project a distinct icon from Save to Library/Downloads; tooltip states the reason when disabled (no project / no Library). Done when the shot + a small test show it.
3. Fix the Media panel clipping at 1366x768 (no horizontal scrollbar, no cut text). Done when the shot shows it.
4. Report; queue follow-up review `3614b101b-UIREVIEW-REACH-10-browser-send-to-project.md` (Opus).

## Manager decisions
Keep one open project only; Documents target stays dark; no new IPC.

# Task

Status: done
Model: opus
Id: UIREVIEW-REACH-10-browser-send-to-project
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: FIX-REACH-10-browser-send-to-project-review
Owns: planning/reports/UIREVIEW-REACH-10-browser-send-to-project.md, planning/queue-b (one fix task file only if FAIL)
Must-not-touch: src/, native/, test/, scripts/, baselines

# Goal
UI reviewer (independent). You did NOT build this screen. Re-review Browser Send to project after FIX-REACH-10.

Targets / evidence:
- Context menu with **Send to projectâ€¦**: `planning/app/shots/reach-10-ctx-{mirage,light,hardware,hc}-1366x768.png`
- Media bulk **Send to project N** (Library on, items selected): `planning/app/shots/reach-10-media-bulk-*-1366x768.png`
- Captures row Send: `planning/app/shots/reach-10-captures-*-1366x768.png`
- Finished Downloads row Send: `planning/app/shots/reach-10-downloads-*-1366x768.png`
- Overview: `planning/app/shots/reach-10-browser-send-to-project-*-1366x768.png`
- Builder report: `planning/reports/FIX-REACH-10-browser-send-to-project-review.md`
- Board intent: BrowserV5 Send to project (page menu + Library/project path)

## Checkpoints
1. Read EVERY listed app shot yourself (Read the images). Check standing owner rules (menu row; honest UI; tokens).
2. Write/replace `planning/reports/UIREVIEW-REACH-10-browser-send-to-project.md`: verdict PASS or FAIL; difference table (element | board/intent | app | difference | severity); MISSING with reason.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b101c-FIX-REACH-10-browser-send-to-project-review.md` (Status: ready, Lane: B, Owns from parent FIX) and note that a new review `3614b101d-UIREVIEW-â€¦` must follow. Then set Status: done.
4. If PASS: set Status: done.

Never change product code in this task. Commit the report (`git add -f`).

## Manager decisions (from builder)
Keep one open project only; Documents target stays dark; no new IPC. Harness context-menu shot uses DOM ContextMenu seeded from `buildMenu` (overlay child windows are not in CDP screenshots).


## Moved from lane B (2026-11-15T11:43:54)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.


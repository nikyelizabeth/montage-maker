## STATE (updated 2026-11-08 by claude-opus)
Last commit: ea7853f3 (before this task's report commit)
Done: CP1 (build + qa:ui 1366x768@100, music-hc shot == baseline, Audio: ready), CP2 not needed (baseline already refreshed in 0ba1751e), CP3 report
Next action: none; task done
Failing: qa:ui "harness run no results written" from uncommitted sharding edits in planning/app/checks/qa-ui-harness.mjs (not this task)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/app/checks/*, shots, CURRENT-RULES.md left untouched)

# Task

Status: done
Model: haiku
Agents: claude-opus
Id: UX-music-hc-baseline-1366
Release: 1.6.9
Lane: A
Size: small
Depends: UX-music-docked-mixer-and-meter-strip
Owns: test/ui/baselines/music-hc-1366x768@100.png only
Must-not-touch: src/, native/, every other baseline, project format

# Goal
Parent UX-music-docked-mixer-and-meter-strip replaced the thin "OUT | âˆ’âˆž dB" line under the Music transport with a 12-bar level meter strip (~28 px tall), which moves the Music page content down ~10 px. Its qa:ui `--update-baselines` run at 1366x768@100 rewrote music-mirage and music-light (committed) but stalled before music-hc. Stated cause for this refresh: the meter strip, nothing else.

## Checkpoints
1. `npm run build`, then `npm run qa:ui -- --matrix=pr --only=1366x768@100` (foreground, timeout 600000). Done when: Read planning/app/shots/qa-ui/music-hc-1366x768@100.png and the baseline; the ONLY difference is the 12-bar meter strip + the content shifted below it, and the shot shows "Audio: ready" (not "startingâ€¦": an engine-not-ready shot must not become a baseline; re-run if so).
2. Refresh: `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines`; `git add` ONLY test/ui/baselines/music-hc-1366x768@100.png; commit; then `node planning/app/restore-baselines.mjs` so no other rewritten baseline stays dirty. Done when: `git status --short -- test/ui/baselines` is empty.
3. Report planning/reports/UX-music-hc-baseline-1366.md (Agent, Result, the qa:ui music-hc row before/after).

## Manager decisions (already made by the parent)
- Only the music-hc row; the other 1366x768@100 failures (library/home/convert/split/jobs/browser/settings/profile/player/dialog, video-light/hc) are the menu-row drift owned by 3451yz, not this task.
- If the run stalls again (no new baselines for 10 min), stop it, commit nothing, report `partial`.

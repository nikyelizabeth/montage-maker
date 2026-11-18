## STATE (updated 2026-11-18 by claude)
Last commit: 4b1ac437c 1.6.15 prep: pin PREP-1.6.15 report SHA e6e79dac0 in STATE/log (cursor)
Done: none (checkpoint 1 blocked: electron binary missing, npm rebuild electron denied by permission mode)
Next action: a human or runner with permission runs `npm rebuild electron` in montage-maker-dev (or otherwise restores node_modules/electron/dist/electron.exe), then re-runs checkpoint 1 and 2
Failing: planning/hw.ps1 check planning/app/checks/mx5a-gr-meter.mjs -> electron.exe not found (node_modules/electron/dist missing); npm install reports "up to date"
Files in progress (uncommitted): none

# Task

Status: blocked
Model: haiku
Agents: claude-haiku
Id: MX5a1-gr-meter-harness-shot
Release: 1.6.11
Lane: A
Size: small
Depends: MX5a-strip-gain-reduction-meters
Owns: planning/app/checks/mx5a-gr-meter.mjs, planning/app/shots/mx5a-gr-meter-1280x800.png, planning/reports/MX5a1-gr-meter-harness-shot.md
Must-not-touch: src/, native/, docs/MAP.md

## Goal
MX5a checkpoint 3 remainder: the one harness screenshot of the mixer strip's gain-reduction meter at 1280x800. MX5a could not take it: `planning/app/checks/lib/fresh.mjs` found no electron.exe (`node_modules/electron/dist` is missing in this worktree and `..\montage-maker\node_modules\electron` does not exist).

## Checkpoints
1. Make electron available to the harness (npm ci / `npm install` is allowed, public registry, no lockfile change) or find the path the harness expects. Done when `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5a-gr-meter.mjs` prints `grMeters >= 1`, `grLabel` "... gain reduction = 0.0 dB", `dataGr` "0.00".
2. Commit the shot with `git add -f planning/app/shots/mx5a-gr-meter-1280x800.png`; look at the image: four meters (L, R, RMS, GR) fit the strip with no overlap in the Mixer at 1280x800. If they overlap, queue a CSS fix (styles.css `.mx-meters`, 4 columns).

## Manager decisions
- The check script already exists (written by MX5a); only run it, do not change src.

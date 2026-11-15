# Task

Status: queued
Model: opus
Agents: claude,cursor
Id: FIX-REACH-07-browser-downloads-review-2
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-07-browser-downloads-panel
Owns: src/renderer/src/components/BrowserDownloads.tsx, src/renderer/src/styles.css (Browser downloads rules only), test/browserDownloads.test.ts, planning/app/checks/reach-07-browser-downloads.mjs, planning/app/shots/reach-07-browser-downloads-*, docs/help/browser/images/browser-downloads-mirage.png, planning/reports/FIX-REACH-07-browser-downloads-review-2.md
Must-not-touch: native/, preload/main IPC, other studios, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the differences from planning/reports/UIREVIEW-REACH-07-browser-downloads-panel.md. Board: planning/designs/concept/BrowserV5.png (Downloads rows).

## Checkpoints
1. Progress bar visible per row (running, paused, queued, done) in Mirage/light/hardware/HC: find why `<ProgressBar>` is invisible inside `.browser-dl-row` (height, fill colour token, flex/centering) and fix with shared tokens. Done when: the four theme shots show a bar under each row and the harness asserts bar height > 0 and fill width matches the percent.
2. Left-align the title with the % right-aligned on the same line; left-align the one-line status with action icons pinned to the right edge; rows still nowrap at ~310 px. Done when: harness asserts title left edge < pct left edge and actions right edge within the row; shots show it.
3. Re-shoot the 5 shots (dismiss the stray Ctrl K tooltip first), refresh the help image, run typecheck + test/browserDownloads.test.ts + the reach-07 check.
4. Report with a before/after table. No further UIREVIEW (review-loop cap); remaining polish (status dot, tooltip placement) goes to queue-hold.

## Manager decisions
- Downloads stays its own box; Captures stays dark until REACH-08; no new IPC; help text stays behind "?".

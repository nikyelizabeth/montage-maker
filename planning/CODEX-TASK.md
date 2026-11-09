## STATE (updated 2026-11-09T11:10Z by claude-opus)
Last commit: (this commit) UX-baseline-refresh-after-ui-batch: 117 of 142 qa:ui baselines refreshed
Done: pairs + attribution of all 142 rows; 117 refreshed; verification pr run 701/24/5 (24 = held-back video/player rows); fix task 3451z86 queued; report
Next action: none (task done); 3451z86 handles the 25 held-back rows.
Failing: qa:ui pr 24 visual fails (video-* transport disabled, player-* focus ring), all listed in 3451z86
Files in progress (uncommitted): none of mine (pre-existing shared planning files left as they were)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UX-baseline-refresh-after-ui-batch
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: test/ui/baselines (refresh), planning/reports/fidelity (pair images), planning/reports/UX-baseline-refresh-after-ui-batch.md
Must-not-touch: src/ (a real regression goes into a fix task, not here), thresholds, harness

# Goal
3451yz3 found 26 qa:ui rows at 1366x768@100 that differ from the committed baselines and refused to refresh any because the diffs are not label-only. Those diffs come from the 1.6.9 UI batch that the manager has SIGNED OFF (planning/reports/fidelity/SIGNOFF.md, 2026-11-08/09 lines): menu row merge + "Music Video" rename, Music bar + meter + estimate chip, docked mixer + Mix view, PIN pad, Browser bar/panels/lock, one page selector on the left, Timeline/Clip under Edit, Video bar narrow estimate + More, navigation store.
For EACH failing row (run `npm run qa:ui -- --matrix=pr` in the background + `node planning/app/wait-qa-ui.mjs <ISO>`; then the other combos the pr matrix covers):
1. Read the baseline and the new shot (use planning/app/checks/rename-pairs.mjs or compose side-by-sides).
2. Attribute every visible difference to a signed-off change above. If ALL differences are attributable â†’ refresh that row.
3. Anything NOT attributable (layout break, missing control, clipped text, wrong colour) â†’ do NOT refresh that row; queue ONE fix task `3451z86-FIX-...` listing each such row + region, and say so in the report.
Report: table row | differences | attributed to | refreshed y/n. Done when a final pr qa:ui run has 0 fails except rows listed in the fix task.

## Platform fit
- Reuses: qa:ui harness, rename-pairs script
- Registers: none
- Specialised: none
- Tests: qa:ui pr matrix
- New shared pattern?: no
- Workflow: n/a (baselines)
- Priority tier: n/a
- Map: none
- Deviations from the board: none

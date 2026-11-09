## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) CP2-CP4 baselines (24 rows) + report; CP1 = 3f58dda3
Done: CP1, CP2, CP3, CP4 (qa:ui pr 725 pass / 0 fail / 5 untested)
Next action: none, task done.
Failing: test/polySynthNative.test.ts "native test binary is stale" (pre-existing mtime guard, unrelated, see report)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-qa-ui-unattributed-baseline-rows
Release: 1.6.9
Lane: A
Size: medium
Depends: UX-baseline-refresh-after-ui-batch
Owns: src/renderer/src/components/PreviewPlayer.tsx, src/renderer/src/components/TransportBar.tsx, src/renderer/src/components/MediaPlayer.tsx (only if a real regression is found), test/ui/baselines (only the 25 rows below), planning/reports/FIX-qa-ui-unattributed-baseline-rows.md
Must-not-touch: thresholds, qa-ui-harness.mjs / fresh.mjs / scripts/qa-ui (lane B owns them), any other baseline row
Tests: npm run typecheck; tests covering any src file changed; qa:ui pr matrix (background + node planning/app/wait-qa-ui.mjs)

# Goal
UX-baseline-refresh-after-ui-batch refreshed 117 of 142 failing qa:ui rows (all diffs attributed to the signed-off 1.6.9 UI batch + the lane B harness determinism changes). 25 rows were NOT refreshed because a difference could not be attributed. Pairs (HEAD baseline | new shot | red diff): planning/reports/fidelity/baseline-refresh/<row>.png; zone counts in pairs.tsv.

| Rows | Region | Difference |
|---|---|---|
| video-{mirage,light,hc}-{1366x768,1920x1080}@{100,150} (12) | Video Quick, preview transport row above the timeline (Play/Stop/start/end/step/1x) | all transport buttons disabled (dimmed) in the new shot; enabled in the baseline. Both shots show "Library or settings changed - Rebuild". TransportBar.tsx unchanged since b9864de1, so the cause is the engine prop (no preview engine at shot time) |
| player-{mirage,light,hc}-{1366x768,1920x1080}@{100,150} (12) | Media Player dock, bottom right | focus ring on "Open file(s)..." in the new shot only (dock autofocus kept by the harness's dialog rule) |
| music-mirage-1366x768@100 (1) | Music studio transport + status line | "Audio: starting..." with transport disabled and no meter in the new shot; "Audio: ready, 48 kHz" in the baseline and in every other music row (timing: the first theme after switching to Music). Verification run: pass (flaky) |

# Checkpoints
1. Video transport: find why the Quick preview transport is disabled in the qa-ui project (2 photos, 4 s scene) â€” compare with build of b4c82e21^ if needed. Done when: the cause is named in the report with file:line; if it is a regression it is fixed (+ a small test) and the shot shows enabled transport; if it is correct behaviour (no preview built yet, missing-library fixture), say why and refresh the 12 video rows.
2. Player focus ring: find which commit made the dock focus "Open file(s)..." on open. Done when: intended (a11y, focus on first action) -> refresh the 12 player rows with that reason; unintended -> fix + refresh.
3. music-mirage-1366x768@100 (NOT refreshed; it PASSED against its HEAD baseline in the parent's verification run, so it is an intermittent timing state, not a UI change): done when two consecutive pr runs show "Audio: ready" for this row (if not, it is a harness wait gap: write it in the report for lane B; do not edit the harness), then refresh it.
4. Final `npm run qa:ui -- --matrix=pr`: 0 visual fails for these rows. Commit only the rows decided above; `node planning/app/restore-baselines.mjs` afterwards so no other baseline is left dirty.

# Manager decisions (already made by UX-baseline-refresh-after-ui-batch)
- Baselines are taken with the working-tree harness, which is lane B's ARCH-qa-ui-determinism(-residual) harness (planning/ is a shared junction; committed on lane-b, a82601a4, not yet merged). Its fixed inputs (missing-library fixture, fixed Date, CPU/Disk text, CLOSE_PLAYER) count as attributable, not UI regressions.
- A difference is refreshed only when every changed region maps to a signed-off change (SIGNOFF.md 2026-11-08/09) or that harness stabilisation.

## Platform fit
- Reuses: qa:ui harness, baseline-refresh-pairs.mjs / baseline-refresh-apply.mjs (planning/app/checks)
- Registers: none
- Specialised: none
- Tests: qa:ui pr matrix
- New shared pattern?: no
- Workflow: n/a
- Priority tier: n/a
- Map: none
- Deviations from the board: none

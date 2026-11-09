# FIX-qa-ui-unattributed-baseline-rows

Agent: claude-opus
Result: done
Release: 1.6.9 · Lane A

## Journey status
No journey stage regressed. One user-visible regression fixed: the Video transport (timeline toolbar and the Quick preview transport) was drawn at 22 % opacity, so it looked disabled although every button worked.

## What and why

### CP1 Video transport "disabled": real regression, fixed
- The buttons were **not** disabled. Probe (`planning/app/checks/probe-video-transport.mjs`, replays the harness steps before the video shot) read every timeline transport button as enabled except "1x" (correctly disabled at normal speed). The computed style chain showed `DIV.transport-bar opacity=0.22`.
- Cause: `d2b07283` (1.6.9 UX, 12-bar transport meter strip) styled the music meter segments with `.transport-bar { … width: 8px; opacity: 0.22 }` (`src/renderer/src/styles.css:637` before this fix). `.transport-bar` is also the class of the Video transport button group (`src/renderer/src/components/TransportBar.tsx:48`). The later `.transport-bar { display: inline-flex … }` rule (styles.css ~4434) overrode display/width but not opacity, so every Video transport was drawn at 0.22.
- It was never the preview engine. The engine exists at step 1 (all Quick panes stay mounted; the overview section is open), and the missing-library fixture changes nothing (probe output identical with and without it).
- Fix: the meter segments now use their own class `.transport-meter-bar` (styles.css, `components/music/TransportBar.tsx:56`, and the selector in `planning/app/checks/ux-music-mix-shot.mjs`). The Video `.transport-bar` group keeps its name (about 10 rules and 4 checks depend on it).
- Guard test `test/transportBarClass.test.ts`: no rule targeting the `.transport-bar` group sets opacity or an 8 px width; the meter uses `.transport-meter-bar`.
- Probe shot after fix: `planning/app/shots/probe-video-transport.png` (transport row at full strength, 1x dimmed). The music meter still renders (qa:ui music rows pass; music shot shows the 12 segments).
- 12 video rows refreshed: the remaining differences are the signed-off 1.6.9 chrome batch (studio pill, menu row, light/hc theme body), already attributed by UX-baseline-refresh-after-ui-batch; run-1 diff for video-mirage was limited to the top chrome (region y9-66), so the transport row matched the old baseline again.

### CP2 Player focus ring: intended, rows refreshed
- `autoFocus` on "Open file(s)…" and `role="dialog"` on the launcher dock both come from `0c9bab12` (2026-11-04, UI 1.6.2 HM1 Home Media Player tile): the first action of a dialog gets focus (a11y). `PlayerDock.tsx:61,74`.
- The harness STABILIZE keeps focus inside dialogs on purpose ("dialog autofocus ring is real app UI: kept"). The old mirage baselines already showed the ring; the light/hc baselines did not because `:focus-visible` depended on the input modality left by the previous theme's palette "Player: close". Lane B's CLOSE_PLAYER (real close button) makes it the same in every theme.
- All other zones of the player rows are the signed-off batch (menu row, header nav, "Combined" → "Music Video", status bar) and the fixed harness Date ("Just now").
- 12 player rows refreshed with this reason.

### CP3 music-mirage-1366x768@100: not refreshed (no need)
- Two consecutive pr runs (11:18Z and 11:23Z) both PASS for this row and both shots show "Audio: ready, 48 kHz" with the meter strip.
- Codex decision: its HEAD baseline already shows "Audio: ready", and it passes against it, so it is left unchanged (refreshing a passing row only churns a baseline). The earlier "Audio: starting…" was an intermittent timing state. If it comes back, it is a harness wait gap for lane B (wait for `Audio: ready` before shooting Music); no harness edit here.

### CP4 Final pr run
- Run 1 (before refresh, after fix): `Checks: 730 | pass 701 | fail 24 | untested 5`. The 24 fails were exactly the 12 video + 12 player rows.
- Rows copied with `planning/app/checks/fix-unattributed-apply.mjs` (fixed list of these 24 rows only); `git status test/ui/baselines` showed exactly those 24 files.
- Run 2 (after refresh): `Result: PASS (no critical/high failure)`, `Checks: 730 | pass 725 | fail 0 | untested 5 | blocking 0`.
- `node planning/app/restore-baselines.mjs` run after the commit; no other baseline left dirty.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/transportBarClass.test.ts test/transportFormat.test.ts`: 8 tests, pass 8 (after one fix: the test parser must strip CSS comments).
- `npm run typecheck`: clean.
- `npm run build`: ok.
- qa:ui pr: see CP4.
- Full `npm test`: see the line under "Full suite" below.

## Full suite
- `npm test`: `ℹ tests 3019 · pass 3017 · fail 1 · skipped 1`. The one failure is unrelated to this task (no native file changed; `git status native` clean):
  ```
  test at test\polySynthNative.test.ts:20:1
  ✖ unexposed JUCE synth DSP: ...
    AssertionError [ERR_ASSERTION]: native test binary is stale: run npm run build:native
  ```
  `npm run build:native` was run: MSBuild reports every target up to date and does not relink, so the mtime guard still fires (the source files carry a newer mtime from a checkout than `mm-synth-test.exe`; last native source commit d2dc92a2, 2026-11-08). The guard was not weakened and the build folder was not deleted. Follow-up for a native/lane B task: make `build:native` relink when a source is newer than the binary, or have the guard compare content, not mtime.

## Commits
- 3f58dda3 CP1 fix (meter class rename, guard test, probe)
- (final) baselines + report

## Deviations
- Touched `src/renderer/src/styles.css`, `src/renderer/src/components/music/TransportBar.tsx` and `planning/app/checks/ux-music-mix-shot.mjs`, which are not in `Owns:`. The collision was introduced by the music meter, and renaming the meter class (5 CSS lines + 1 JSX line + 1 check selector) is the smallest safe fix. The alternative (renaming the Video `.transport-bar` group) touches about 10 rules and 4 checks. No thresholds, harness or other baseline rows were touched.
- `excluded.txt` from the parent was not used; a dedicated apply script with a fixed row list was used instead.

## Follow-ups
- Native staleness guard false positive (see Full suite); not queued here (native/lane B scope).
- Lane B note: if music-mirage-1366x768@100 shows "Audio: starting…" again, add a wait for `Audio: ready` in the Music surface step.

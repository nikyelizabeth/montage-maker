# UX-login-fit-and-estimate-shots

Agent: Claude
Result: done

## What / why
Manager review 15:35 PT, two items:
1. Login (PIN keypad) did not fit short windows: at 1440x900 and 1366x768 the column scrolled, the card touched the bottom and the footer was off-screen. The PIN field tooltip covered the Unlock button while focused.
2. Export estimate chip shots only covered Music (no exportable project), so the chip never appeared in the shots.

## Changes (checkpoint 1, commit 61f3e656)
- `src/renderer/src/styles.css` (login block, after `.login-footer`):
  - `@media (max-height: 950px)`: tighter row gap, logo mark 56 px, stacked wordmark 24 px, profile tiles 120 px, card padding 14 px.
  - `@media (max-height: 800px)`: logo 48 px, wordmark 20 px, smaller tile/card/input/unlock padding and gaps, keypad keys 40 px tall (still 40x40 or larger), screen padding 8 px top and bottom.
  - Both rules are height-only; no rule touches the 1440x2000 / 1920x1080 / 1080x1920 layouts.
- `src/renderer/src/components/LockScreen.tsx`: the "Your PIN (4 to 8 digits)…" / "Your app password…" tooltip moved from the input to the "PIN"/"Password" label (hover only). The input keeps its `title` only for the retry countdown. Unlock logic, keypad behaviour and PIN verification are unchanged.
- `planning/app/checks/ux-login-profile-chooser.mjs`: strict fit assertion at 1440x900 and 1366x768 (`scrollHeight <= innerHeight` and footer bottom on screen); keypad shots added at 1366x768.

## Changes (checkpoint 2)
- `planning/app/checks/ux-estimate-ai-shots.mjs`: now makes a Video project (two photo panels, `makeProject` + `open`), then checks and shoots Video advanced and Combined at 1440x900 mirage/light/hc. Home and Music shots are kept as before.
- No change to `Header.tsx`: the chip renders in the Video and Combined bars with an exportable project, so there was no bug to fix.

## Tests and checks (real output)
- `npm run typecheck`: clean (no output after the tsc line).
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx`: `ℹ tests 10 / ℹ pass 10 / ℹ fail 0`.
- `npm test`: `ℹ tests 2952 / ℹ pass 2951 / ℹ fail 0 / ℹ skipped 1`.
- `npm run build`: `✓ built in 691ms` (last build, after the final source change).
- Harness `planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs` (final run):
  - `login fits without scrolling at 1440x900 … {"sh":900,"footB":884,"h":900}` PASS
  - `login fits without scrolling at 1366x768 … {"sh":768,"footB":760,"h":768}` PASS
  - `login content centred vertically at 1366x768 … {"off":1.46,"scroll":false}` PASS
  - `PIN keypad: 12 keys >= 44 px, digits fill the field, delete removes one` PASS
  - all shots written; full run PASS except one flake noted below.
- Harness `planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs` (final run):
  - `Video advanced: estimate chip in the studio bar, before Export` PASS (order: `studio-estimate`, `export-tab`)
  - `Video advanced: AI button shown when the assistant is available` PASS
  - `Combined: estimate chip in the studio bar, before Export` PASS
  - `Music bar rendered` PASS, `{"pass":true}`

## Layout iterations (for the record)
The fit at 1366x768 needed three tightenings: first 866 px content (over by 98), then 784 (over by 16), then 772 (over by 4). The final padding change brought it to 768 px. The 1440x900 fit passed on the first compaction.

## Screenshots
- Login fit: `planning/app/shots/fixtures/login-keypad-{mirage,light,hc}-1366x768.png` (new), `login-keypad-{mirage,light,hc}-1440x900.png` (regenerated), `login-centering-*-1440x2000.png` (regenerated).
- Estimate chip: `planning/app/shots/estimate-ai-video-advanced-{mirage,light,hc}-1440x900.png`, `estimate-ai-combined-{mirage,light,hc}-1440x900.png` (new), plus `estimate-ai-home-*` and `estimate-ai-music-*` (regenerated).
- Shots committed with `git add -f` (planning/ is gitignored).

## Flake
One run of the harness failed `Home: guest off -> … + Add profile shown` (`add:false`, mode `signup`). The next two runs passed. The check reads the Add profile button right after the mode changes, so it looks like a timing race, not caused by these CSS changes. It is not fixed here.

## Not done / follow-ups
- Owner decision 2026-11-08 15:41 PT names the Combined studio "Music Video". The Header still shows "Combined" (`STUDIO_SHORT` in `Header.tsx`, "● Combined studio ▾"). This task did not change that label. It needs its own small task.
- Queue file `planning/queue/3495b-UX-estimate-chip-video-shots.md` asks for the same Video/Combined shots. This task covers it; the runner/manager should close it. Not deleted here (queue files are not edited by agents).
- The 1366x768 fit uses height media queries only. Width is not checked below 1440 px.
- Help page: no change. `docs/help/video/export-estimate-and-assistant.md` already has the estimate/AI text; the new Video/Combined shots were not added to it.

## Dirty tree note
`git status` was not clean on entry (planning docs and older shot baselines were modified by earlier runs). Only this task's files were staged. Unrelated modified fixtures (`login-chooser*.png`, `home-*.png`, `onboarding.png`) were regenerated by harness runs and are left uncommitted.

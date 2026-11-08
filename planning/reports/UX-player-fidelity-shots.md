# UX-player-fidelity-shots
Agent: Claude
Result: done

## What
- `planning/app/checks/ux-player-fidelity-shot.mjs` now takes sizes as arguments (`WxH[@dpr]`, default 1366x768, 2560x1440, 3440x1440, 1920x1080@1.5) and loops one app start per size; no env prefix needed. It ctrl-selects 4 library items (queue reads "Queue · 4 items"), captures Mirage, Light and High-contrast, logs overflow, and makes the PlayerV3 side-by-side.
- No source/CSS change: `--player-top: 72px` measured correct (studio bar bottom 73 px at 100 % and 150 %, dock top 72).

## Evidence (real harness output, `hw.ps1 check`)
- 12 shots + composite in planning/reports/fidelity/: `player-{mirage,light,hc}-{1366x768,2560x1440,3440x1440,1920x1080@1.5}.png`, `player-vs-playerv3-side-by-side.png`.
- Every run: `overflowX:false` (sw == w: 1366, 2560, 3440, 1924), `queueHead "Queue · 4 items"`.
- `npm run typecheck`: clean. `node --import ./test/ts-hooks.mjs --test test/player.test.ts test/playerBounds.test.ts test/playerSources.test.ts`: 31 pass, 0 fail.
- `npm run build` ran OK before the shots. Full `npm test` not re-run (no source change).

## Not done
- Chapter waveform, A-B waveform range, comments/loudness cards, playlist subtitles: hidden per manager decision (no data).
- planning/reports/fidelity/SIGNOFF.md was dirty on entry (not mine); left uncommitted.

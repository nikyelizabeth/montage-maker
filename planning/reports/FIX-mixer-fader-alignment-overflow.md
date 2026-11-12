# FIX-mixer-fader-alignment-overflow
Agent: Claude
Result: partial

## What / why
Root cause of faders "dipping below the box": the vertical fader thumb was centred on the track ends (`bottom: frac*100%` + `translateY(50%)`), so at 0 and max it stuck out 5 px below/above the strip's fader area.

## Changed (commit pending sha in CODEX-LOG)
- `src/renderer/src/components/music/Strip.tsx`: vertical thumb positioned with `--f`; pointer mapping uses the thumb travel range (`THUMB_H`).
- `src/renderer/src/styles.css`: `.mu-slider.v .mu-slider-thumb` travels `calc(var(--f)*(100% - 10px))`, no overhang. Mute "on" is a red M (danger text + soft tint + border, no yellow/accent fill) for strips and global toggles.
- `src/renderer/src/components/MixerDrawer.tsx`: drawer (Music Video) mute uses the same `mu-toggle t-mute` style, tooltip "Mute ... (M)".
- `test/mixerFaderLayout.test.ts` (new, static guards).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts`: 3 pass, 0 fail.
- `npm run typecheck`: clean.
- `npm test` (full, CSS changed): tests 3666, pass 3663, fail 0, skipped 3.

## Not done (follow-up 3554n1-FIX-mixer-fader-alignment-overflow-b.md)
- Checkpoint 1 and 3 real-layout part: no harness screenshots / rect test were run (static test only).
- Music Video full mixer sharing the Music `Mixer` component (owner 19:44/21:43): not done; MixerDrawer/MixerPanel are still separate implementations.
- No side-by-side shots; not verified in the real app.

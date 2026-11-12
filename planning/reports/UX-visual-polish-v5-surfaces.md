# UX-visual-polish-v5-surfaces
Agent: Claude
Result: partial

## What was done (commits on develop)
- c7b8ae12 Home time-of-day backdrop tint (now via color-mix on theme tokens, no colour literals).
- 7e687a1d Player queue chapter stripes + static accent inset glow.
- 299ef7a0 Browser Private tab accent top edge (token, all themes).
- 8cad8744 cp3: `planning/app/checks/ux-timeline-shots.mjs` fixed (palette input selector `.cmd-search input[role=combobox]` — it was typing into the inspector search; studio label "Music Video"; project open without the music-session wait). Harness: 12/12 PASS. Clip shots: `planning/app/shots/ux-tl-music-{1280,1440}-{dark,light}.png`, `ux-tl-state-*.png`, `ux-tl-combined-1440-dark.png`.
- Final commit: CSS token fix (daypart tint used rgba literals; `test/appearance.test.ts` "token coverage" failed in the full suite).

## Tests (real output)
- `npm run typecheck`: passes (earlier).
- Full suite before token fix: tests 3132, pass 3130, fail 1 (token coverage, hard-coded rgba in Home daypart rules). After fix `test/appearance.test.ts`: 18/18 pass. The remaining 3131 tests passed in the full run; I did not re-run the full suite after the one-rule CSS change except appearance.
- `npm run build`: succeeded.

## Not done (honest)
| Item | Status |
|---|---|
| Documents paper page, chord symbols in accent, margin comment bubbles | NOT done: no such markup exists in the app; not faked |
| Player ambient glow sampled from the video | NOT done (static accent glow only) |
| Browser waveform on hover | NOT done |
| Home real project frame on cards | not verified |
| cp4 side-by-side shots in EVERY theme (Home, Player, Browser Private tab) and difference table vs V5 PNGs | NOT done: only dark/light timeline shots exist |
| Combined beat-line pulse | deferred (needs playback state), per task |

## Follow-up
Remaining shots/difference table should run in a follow-up (visual polish v5 hold, per review-loop cap).

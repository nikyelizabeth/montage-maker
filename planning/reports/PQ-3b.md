# PQ-3b: first screen through t(), pseudo-locale switch, in-app layout check

Agent: Claude
Result: partial (feature done; one untracked stray file to delete, layer test not re-run)

## CP1 screen choice
New Music Project dialog (`src/renderer/src/components/music/NewMusicDialog.tsx`, DAW-B6, a 1.6.9 Music screen with plain text). Strings moved, all in `EN_CATALOGUE`: `common.cancel`, `common.create`, `newMusic.title`, `newMusic.intro`, `newMusic.startFrom`, `newMusic.tempo`, `newMusic.timeSignature`, `newMusic.beatsPerBar`, `newMusic.beatUnit`, `newMusic.sampleRate`, `newMusic.rateKhz` (`{khz} kHz`, number formatted by `Intl`, no concatenation).

## CP2-3 code
- `src/renderer/src/store/i18n.ts`: `t()` reads `?locale=` once.
- `src/shared/i18n.ts`: `resolveLocale(env, packaged)` (pseudo only with MONTAGE_USER_DATA or MM_DATA set and not packaged), `sanitizeLocale`.
- `src/main/index.ts` (main window load): passes `locale=en-XA` in the query only when resolved. Small deviation: this file is not in `Owns`, but a renderer cannot read the env, and the change is 4 lines.
- `test/i18nLocale.test.ts` (new) 3/3, `test/i18n.test.ts` 6/6: `node --import ./test/ts-hooks.mjs --test test/i18n.test.ts test/i18nLocale.test.ts` -> tests 9, pass 9, fail 0.
- `npm run typecheck` clean. `npm run lint:i18n` -> "OK: no new hard-coded user-facing strings in changed renderer TSX against HEAD". `npm run build` OK.

## CP4 in-app check
`planning/hw.ps1 check planning/app/checks/i18n-pseudo-locale.mjs` -> 5/5 passed (English text unchanged; pseudo text at 1280x800 150 % and 3840x2160 100 %; no element outside the dialog, no row overlap, no cut-off text, dialog inside the window).
Shots: `planning/app/shots/i18n-new-music-en-1280x800-100.png`, `i18n-new-music-en-XA-1280x800-150.png`, `i18n-new-music-en-XA-3840x2160-100.png`.

| Element | English | Pseudo-locale | Status |
|---|---|---|---|
| Title, intro, labels, Cancel/Create | plain | accented, +30 % padded, bracketed, fit | ok |
| Time signature row | beats and unit stack on two lines | same | pre-existing layout, unchanged |
| Template names (Songwriter, Empty) | English | English | not extracted (from `shared/music/starter`) |
| `{khz} kHz` options | `44.1 kHz` | `[44.1 kHž~~~]` | ok |

## Full suite
`npm test` (junit run): two failures. (1) pre-existing `qaUi` RenderMixDialog "6 raw controls, allowed 4". (2) mine: the UI layer test rejected `src/renderer/src/i18n.ts` ("outside a known layer folder"). I moved the helper to `src/renderer/src/store/i18n.ts` (model layer) and re-pointed the import; typecheck and lint:i18n clean afterwards. The old file `src/renderer/src/i18n.ts` is an untracked leftover that this session's permissions could not delete: **delete it by hand** (it is not committed); until then the layer test still reports it. The suite was not re-run after the move.

## Not done
Template names in `shared/music/starter` (next remaining item).

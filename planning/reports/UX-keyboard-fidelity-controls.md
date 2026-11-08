# UX-keyboard-fidelity-controls
Agent: claude
Result: done

## What
Touched: `components/music/OnScreenKeyboard.tsx`, `components/music/pianoRoll.css`, `test/keyboardProfilePrefs.test.ts` (new), fidelity shots.
- cp1: velocity mode, scale display, Key/Scale/Voicing/Strum now use the shared `SegmentedControl` / `Select`; velocity uses the shared `Slider`. No native `select`/`range` with qa-ui-allow remains for those (Key root stays a shared `Select`, 12 values).
- cp2: range bar moved above the keys; keys and wheels 104px so the keys are not clipped in the Keys tab shot.
- cp3: prefs (`mm.onScreenKeyboard*` in renderer localStorage) are per profile because each profile has its own Electron userData folder. Test `keyboardProfilePrefs.test.ts` shows profile A's prefs never appear in profile B.
- cp4: rebuilt, harness re-run, `planning/reports/fidelity/keyboard.png` and `music.png` recomposed.

## Evidence
- `npm run typecheck`: clean.
- keyboardProfilePrefs + keyboardExtras + onScreenKeyboard tests: 10 pass, 0 fail.
- Harness `ux-screen-keyboard-shot.mjs`: 3/3 passed (after `npm run build`; the first run used a stale build and still showed selects).
- `npm test`: tests 2903, pass 2902, fail 0 (1 skipped).
- `npm run build`: ok.
- Shots: planning/app/shots/ux-screen-keyboard-keys-tab.png, ux-screen-music-edit-keys.png; composed planning/reports/fidelity/keyboard.png, music.png.

## Not done
- Fidelity sign-off (SIGNOFF.md) is the manager's. Keys remain slightly shorter than the board; Music layout still mixer-heavy versus Main.png (layout, not keyboard control).
- No follow-up queue file: the task scope is complete.

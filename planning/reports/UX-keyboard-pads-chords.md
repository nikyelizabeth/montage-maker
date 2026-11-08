# UX-keyboard-pads-chords

Agent: claude
Result: done

## What
On-screen keyboard (`OnScreenKeyboard.tsx`) gets Keys / Pads / Chords modes.
- Mode switch: shared `Button` segmented group; chosen mode is remembered per track type (`instrument`, `drum`, `sampler`) in localStorage (`mm.onScreenKeyboard.modes`). Drum/sampler default to Pads.
- Pads: 4x3 grid (pitches 36..47), names from `padNames(slotNames)` with default kit fallback (Kick, Rim, Snare ...), computer keys Q W E R / A S D F / Z X C V on each pad, `.lit` glow in `--ok` green while held, velocity from the click position, same paired `HeldNotes` / `NoteSink` path as the keys.
- Chords: 7 diatonic buttons for the chosen key (C minor shows Cm D° D# Fm Gm G# A#), voicing Triad / 7th / 9th, strum Off / Up / Down (25 ms per note), computer keys 1-7, the keyboard keys light for the chord notes; notes are ordinary paired note-on/off. Key/scale/voicing/strum are local selects in the chord bar (project key is not in the project model yet).
- Help text lives only in the "?" popover and tooltips.
- Pure logic in new `src/shared/music/keyboardModes.ts`; `HeldNotes.releasePrefix` added.

Touched: `src/shared/music/keyboardModes.ts` (new), `src/shared/music/onScreenKeyboard.ts`, `src/renderer/src/components/music/OnScreenKeyboard.tsx`, `pianoRoll.css`, `test/keyboardModes.test.ts`, `planning/app/checks/ux-keyboard-modes.mjs`.

## Evidence
- `npm run typecheck`: clean.
- `test/keyboardModes.test.ts`: 8 pass, 0 fail (chord spelling C minor, C major, A minor, F# major, voicings, strum offsets, pad/chord key maps, pad names, mode prefs, paired release).
- Full suite (`node --import ./test/ts-hooks.mjs --test ... --test-reporter=dot`): no failures. The first full run failed `controls: ... raw controls` for OnScreenKeyboard.tsx (15 raw controls, allowed 0); fixed by moving toolbar buttons to the shared `Button` and marking the instrument surfaces and compact selects `qa-ui-allow`; qaUi 6/6 after.
- `npm run build`: ok. `npm run design:check`: OK.
- Harness `planning/hw.ps1 check planning/app/checks/ux-keyboard-modes.mjs`: `padHeld: true`, `chordLitKeys: 3` (triad), `chordReleased: true`. (`padsRendered`/`chordsRendered`/`chordLabels` printed nothing because the probe expressions lacked `return`; the shots show 12 pads and Cm D° D# Fm Gm G# A#.)
- Shots: `planning/reports/fidelity/keyboard-modes-pads.png`, `planning/reports/fidelity/keyboard-modes-chords.png`.

## Not done / deviations
- No single side-by-side `keyboard-modes.png` next to KeyboardV2.png: two separate shots instead (no image-compositing tool). The pad glow in the pads shot was taken before the `--ok` change (accent pink); the CSS now uses `--ok` and was not re-shot.
- LowerPanel still passes no `sink`, `trackKind` or `padSlotNames`, so the modes light up but do not yet reach the audio/recording path (engine note path is the earlier follow-up from UX-onscreen-midi-keyboard).
- Fidelity sign-off (SIGNOFF.md) not done.

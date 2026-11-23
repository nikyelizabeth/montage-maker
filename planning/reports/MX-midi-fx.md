# MX-midi-fx report (partial)

Agent: Claude
Result: partial (pure model + command done; UI strip and live native path remain, queued as 2300a12b)

## What / why
Pure MIDI FX chain per `docs/spec/music-midi-fx.md`, additive on `track.midiFx` (MUSIC_VERSION stays 1, not inside `instrument`).
- `src/shared/music/midiFx.ts` (new): devices noteEcho, chordGen, randomizer (seeded via existing `seededRandom`, fixed draws per note), velocityCurve, noteLength, plus `noteRepeat` as a REFERENCE only (no second arp). `midiFxProblem` validator (caps: 8 devices, 8 chord notes, 16 echo repeats, 4096 output notes; unique ids; unknown kinds valid and bypassed, unknown fields kept), `planMidiFx` (control/test/export only; sorted, capped, invalid chain = pass-through), `compileMidiFxSnapshot` (POD of enabled known devices for a future native reader), `midiFxUsesNoteRepeat`.
- `model.ts`: `setMidiFx` command ("Change MIDI FX", one undo step, null removes, no-op when absent, instrument/midi tracks only); `musicModelComplexityHelpers.ts` family `midiFx`.
- Groove/quantize untouched (`noteTransforms`); note-repeat untouched; nothing added to exposed-commands.json; no RT code touched.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/midi-fx.test.ts test/noteRepeat.test.ts`: 20 tests, pass 20, fail 0 (first run had 1 fail: echo tail held at velocity 1 because of Math.round; fixed with Math.floor, expectation updated).
- `test/musicModelComplexityHelpers.test.ts` + `test/music-racks.test.ts`: 13 pass, 0 fail.
- `npm run typecheck`: clean.
- Full `npm test`, qaUi set, MAP regeneration: NOT run this session (UI not built yet; do before last commit of the task).
- Harness paused (NO-APP-HARNESS).

## Remaining (2300a12b)
MIDI FX strip/panel (shared ui components, like RackPanel), `musicEdits` helper, qaUi/shortcut/automation/uiSecurity tests, full suite, MAP regen, native live path only if needed (hw.ps1), help is lane B.

## Deviations
Tree had unrelated uncommitted changes (ui baselines, styles.css, nodeEdit.ts); not touched or committed.

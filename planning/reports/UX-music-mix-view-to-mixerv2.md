# UX-music-mix-view-to-mixerv2 (1.6.9)

Agent: Claude
Result: done

## What / why
Owner 2026-11-08: the Music **Mix** view was grey text rows, thin pink faders, a big empty left column and a cut-off Master. It now follows MixerV2.png for everything that is backed by real data. Touched modules: `src/renderer/src/components/music/Mixer.tsx` (strip card, header, board), `src/shared/mixerView.ts` (pure `stripChips`, `sendBars`), `src/renderer/src/styles.css` (new `.mixer:not(.docked)` block; the docked mixer in Arrange keeps its layout), `docs/help/music/view-modes.md`, `docs/MAP.md`, harness check `planning/app/checks/ux-music-mix-shot.mjs` (+ `-1366` wrapper). No native/audio, project-format, protected-data or plugin code touched.

## Board element -> built / MISSING
| Board element | Status |
| --- | --- |
| Full-width row of rounded strip cards, coloured top bar, name in the track colour, selected strip outlined in accent | built |
| Insert slots as tinted chips (real inserts only; bypassed = struck through; "+n" overflow; empty slot = dash) | built (pure `stripChips`, tested) |
| Sends as thin bars (only when the track has sends) | built (`sendBars`, tested; hidden otherwise) |
| Pan in the track colour, value on hover/focus | built as the existing pan slider restyled with a round coloured handle (no new knob control; value in tooltip / aria) |
| Tall fader + gradient meter (green-amber-red) + mono dB under it | built (fader 70 px taller in the full Mix view; numeric peak/max readouts stay for assistive tech, the clip latch is a thin bar) |
| M / S / R buttons (S amber, R red when on) | built (R moved onto the M/S row in the Mix view; stays in the strip menu in the docked mixer; mute-on is now neutral so it differs from solo) |
| Output label at the bottom ("Master" / "-> bus") | built |
| Master strip at the right end, same style, white top bar, never cut off | built (checked: right edge 1417 of 1440, 1343 of 1366) |
| Header: tabs stay; All / Tracks / Buses filter (Buses only if buses/returns exist); Narrow / wide; Fader top into a menu; pan law into the Master menu | built (`focusPanLaw` opens the Master menu first) |
| No empty left area; strips start at the left edge and scroll sideways | built (empty `.music-main` is hidden; first strip 8 px from the edge) |
| VCAs row | MISSING (no VCA feature; 3554n / 1.6.10) |
| GR / width / phase meters, "Sends" level values per strip | MISSING (no such meter data) |
| Snapshots A/B | MISSING (no feature) |
| Reference track pill, mix loudness readout, Bounce | MISSING (no feature) |
| Per-strip input chip and FX-return/bus "Snapshot" bits | MISSING (no feature) |

Decisions: the Tools panel (recorder, metronome, tuner) is now collapsed by default in the full Mix view (one click away, nothing removed) so the strips fit; light theme names use a colour/text mix for contrast; "Out 1-2" under Master was NOT added (no real data).

## Checks (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/stripSummary.test.ts`: 3 tests, 3 pass (chips, send bars added).
- `npm test`: first run 2937 tests, 2 fail (`dawSurfaces` header class, `qaUi` raw-controls allowlist) - both caused by my change and fixed (header class restored, raw `<button>` replaced by shared `Button`); re-run of `test/dawSurfaces.test.ts test/ui/qaUi.test.ts`: 29 pass, 0 fail. I did not re-run the whole suite a second time.
- `npm run design:check`: OK. `npm run docs:map:check` was stale -> `npm run docs:map` regenerated.
- `npm run build`: OK.
- Harness `ux-music-mix-shot.mjs` (1440x900) and `-1366.mjs`: 5/5 PASS each (8 strips, chips and 2 send bars from real data, Master not cut off, strips at left edge, Buses filter -> 2 strips).
- `npm run qa:ui -- --matrix=pr --only=1366x768@100`: PASS (pass 202, fail 0, untested 5 = screens not present in this build, blocking 0). No baseline changed, so no baseline refresh / restore needed.

## Screenshots
`planning/reports/fidelity/music-mix-{mirage,light,hc}-{1440x900,1366x768}.png`; side by side with the board: `planning/reports/fidelity/music-mix.png`; help image `docs/help/music/images/mix-view-strips.png`.
Known: at 1366x768 the strips are taller than the window, so the Mix view scrolls vertically (M/S row is at the fold). Meters are empty in the shots because no audio plays. The fixture shows the truthful "Saved insert effects are not supported by this version's playback" notice (the project has inserts).

## Follow-ups / not done
- Manager fidelity sign-off for the Mix view (planning/reports/fidelity/SIGNOFF.md) - not mine to write.
- A fader height that adapts to the window (fit 1366x768 without scrolling) was not attempted.
- VCAs, GR/width/phase meters, snapshots, reference, loudness, Bounce: 3554n (1.6.10).

# UX-music-docked-mixer-and-meter-strip (1.6.9)

Agent: claude-opus
Result: partial (all three UI items done and checked; the music-hc 1366x768@100 baseline was not refreshed because the update run stalled; follow-up planning/queue/3451yga-UX-music-hc-baseline-1366.md)

## Journey status
Music creator journey: no stage regressed. Arrange and Mix views still open, mix, solo, route and show meters; the change is visual plus a fixed-height send area.

## What and why
Touched modules: renderer music components (Mixer.tsx, TransportBar.tsx, MusicWorkspace.tsx), shared pure view helpers (src/shared/mixerView.ts, src/shared/music/transportFormat.ts), styles.css (mixer + transport meter rules). No model, IPC, project format, native or timing change.
1. **Docked mixer = Mix view cards, narrow form.** The dock already rendered the same `TrackStrip`; the old look came from `.mixer.docked` CSS that hid the top bar, chips, sends and output and moved the name to a pink chip at the bottom. The strip card rules (`.mixer:not(.docked) …`) now apply to every mixer (`.mixer …`); `.mixer.docked` keeps only narrow sizes (60 px cards, 24 px knob, 3×4 px meters, xs dB on one line). Master card follows the last strip in the same row (`.mx-board` is a flex row again, not `display: contents`). Removed the duplicate "docked right · drag to resize" label above the dock (the Mixer title already says it; now in sentence case like MainV3).
2. **Aligned Mix rows.** New `sendSlots()` (fixed SEND_SLOTS = 2 rows, "+n" for more, like `stripChips`); every strip always reserves the send area (36 px, "SENDS" caption; empty rows invisible, never fake bars). Master reserves the same send area and knob row, so its fader lines up. Strips container is `flex: 0 1 auto`, so Master sits directly after the last strip and stays in view (strips scroll) only when the row overflows.
3. **Meter strip.** `TransportMeter` is now 12 ascending bars (28 px tall; 7 teal `--track-3`, 3 amber `--warn`, 2 purple `--mirage-violet`; unlit bars at 22% opacity, so all dim when silent) fed by the same `meters.outputPeak` events, `role="meter"` with dB value text, held peak dB to the right. Pure `meterLitBars()` / `meterBarZone()` with tests. LUFS readouts stay MISSING (no loudness data from the engine).

## Commits
- see CODEX-LOG line (single commit for this task).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/stripSummary.test.ts test/transportFormat.test.ts`: tests 10, pass 10, fail 0.
- `npm test`: tests 2963, pass 2962, fail 0, skipped 1.
- `npm run build`: ok (electron-vite, renderer built in 850 ms).

## In-app checks
`planning/app/checks/ux-music-mix-shot.mjs` extended (rows aligned, Master after last strip, docked cards, docked Master, dB on one line, 12-bar meter). Run via hw.ps1:
- 1440x900: 11/11 PASS. Fader tops `[467 ×8]`, Master fader 467, M/S rows `[718 ×8]`, Master gap 8 px. Docked: 8 cards, radius 8px, top bar 4 px, name below the bar, 8 knobs / 8 M / 8 outputs, Master gap 4 px, same row, in view, no wrapped dB. Meter: 12 bars, 28 px.
- 1366x768 (`ux-music-mix-shot-1366.mjs`): 11/11 PASS, same values.
- `ux-music-bar-shot.mjs`: 8/8 PASS (studio bar not clipped in 3 themes; meter shows a playing level −24.0).
Shots (planning/reports/fidelity/): music-arrange-{mirage,light,hc}-{1440x900,1366x768}.png, music-mix-{mirage,light,hc}-{1440x900,1366x768}.png. Side-by-sides: music-arrange.png (MainV3 | app), music-mix.png (MixerV2 | app).

## qa:ui 1366x768@100
- Run 1 (concurrent with npm test): 35 fail; music rows shot while the engine was still "starting…" (transport disabled, meter not mounted) — not used.
- Run 2 (alone): FAIL pass 167 / fail 35 / untested 5. Music rows: music-mirage 2.66%, music-light 1.63%, music-hc 2.70% (region y143+: the new meter strip and content shifted ~10 px). All other failures (library/home/convert/split/jobs/browser/settings/profile/player/dialog-command-search in 3 themes, video-light/hc x8-305 y564-584) are the existing menu-row drift left to 3451yz; identical counts before my baselines.
- `--update-baselines` run stalled after ~10 min (rewrote 15 baselines, music-hc not among them). Committed ONLY music-mirage and music-light (Read both: engine ready, new meter strip, nothing else changed); every other rewritten baseline restored with `node planning/app/restore-baselines.mjs`. music-hc → 3451yga.

## Self-check vs boards (images Read: MainV3.png, MixerV2.png, music-arrange-mirage-1440x900, music-mix-mirage-1440x900, music-arrange-light-1440x900, music-arrange-mirage-1366x768)
| element | board | app | status |
|---|---|---|---|
| Docked strip style | cards, coloured top, name, chips, sends, knob, fader+meter, dB, M/S, output | same, 60 px cards | fixed |
| Docked name position | name chip at the bottom (board) | name at the top under the colour bar | per task text ("coloured top bar + name at the top"), matches Mix view |
| Docked Master | at the end of the row | directly after the strips (4 px), stays in view when strips scroll | fixed |
| Docked row labels (INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT) | left column of labels | not shown | MISSING: needs a shared label column; low priority, left to review |
| Docked fader height | faders fill the dock height | fader uses the Mixer height setting (shorter) | MISSING: user-set height (⋯ menu); auto-fill is a follow-up idea for review |
| Mix rows alignment | every strip same section heights | fader tops, dB and M/S identical on all 8 strips + Master fader | fixed |
| Mix Master placement | right after the last strip | right after (8 px), not pinned unless overflow | fixed |
| Mix GR / WIDTH / PHASE rows | shown | not shown | MISSING: no gain-reduction/width/phase data (unchanged, honest) |
| Meter strip | ~12 coloured bars, ~28 px, left under transport | 12 bars 28 px teal→amber→purple, dB right | fixed |
| Meter bar heights | varying (spectrum-like) | ascending ramp | deliberate: only a single output level exists, no spectrum data |
| LUFS / TP readouts | SHORT / INTEGRATED / TP on the right | not shown | MISSING: engine sends no loudness data |
| Snapshot A/B in dock header | shown | not shown | MISSING: no snapshot feature (out of scope) |
Manager sign-off requested via the queued UI review 3451yg1.

## Follow-ups
- planning/queue/3451yga-UX-music-hc-baseline-1366.md (music-hc baseline, cause: meter strip).
- Existing review planning/queue/3451yg1-UIREVIEW-UX-music-docked-mixer-and-meter-strip.md.

## Deviations
- Dirty planning/app/shots/* from earlier sessions were left uncommitted (the mix-shot check also rewrote planning/app/shots/music-mix-mirage-*.png; not committed).
- Help page: no new user feature or journey stage (visual restyle of existing mixer/meter); help text unchanged.

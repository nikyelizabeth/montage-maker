# FIX-UX-music-docked-mixer-and-meter-strip-review (1.6.9, queue 3451yg1a)

Agent: claude-opus
Result: done (pending manager sign-off and the independent re-review 3451yg1b)

## Journey status
Music Studio arrange/mix journey: unchanged in function, no regression (all controls kept; full npm test green). Visual fixes only, plus one view-preference default (minimum fader height 90).

## What / why
Fixes every high/medium finding of planning/reports/UIREVIEW-UX-music-docked-mixer-and-meter-strip.md.
Touched modules: shared UI library (`src/renderer/src/ui/Display.tsx` new `Notice`, `ui.css`, `index.ts`, Gallery), Music studio renderer (`MusicWorkspace.tsx`, `TransportBar.tsx`, `Mixer.tsx`, `Strip.tsx` LevelMeter, `ArrangementLanes.tsx` removed the unused `OutputMeter`), `src/shared/mixerView.ts` (pure `wholeStripsWidth`, default fader height), `styles.css`. Not touched: native/, mixer data model, transport timing, project format, insert playback/export logic.

| # | finding | fix |
|---|---|---|
| H1 | raw insert-effects sentence | new shared `Notice` (warn icon, tinted, padded, ✕). Same condition (`musicRenderRefusal`) and same text. ✕ hides it for the app session (session storage keyed by the text). Mix render still refuses independently (RenderMixDialog / main). |
| H2 | sliced docked strip | the strip row is cut at a whole-strip boundary (`wholeStripsWidth`, measured with ResizeObserver) and scrolls with scroll-snap one strip at a time; scrollbar shows that more strips exist |
| H3 | empty bar under the meter | the playhead scrub control now lives in the meter row as a slim line (right of the meter); meter bars 8 px wide, 50–100 % of 28 px |
| M1 | short docked faders | docked mixer is a column; the board fills the dock; fader row grows (never below the minimum fader height) |
| M2 | idle meters look empty with "--" | meters always show the dim unlit gradient; the lit part uses the same gradient sized to the meter (container units); the hold line is not drawn at the floor |
| M3 | Master meter/dB row | Master meter uses the strip meter column; invisible M/S + output rows keep the Master dB on the strips' dB row (Master has no mute/solo in the model: MISSING, "⋯" kept) |
| M4 | Mix 1366x768 M/S below the fold | cards fill the panel height and shrink to fit (min fader 90 px); dB, M/S and routing visible at 1366x768 |
| M5 | Add group / Add return clipped | Add row visible above the "Start your song" bar at 1440x900 and 1366x768 |
| M7 | docked row labels | label column EFFECTS / SENDS / PAN / OUT at the left of the docked strips (strips' own SENDS caption hidden, space kept) |
| U1 | two output meters | status-bar "Output" meter removed; transport meter strip is the one output meter (also in Audio setup and on the Master strip) |
| M6 | ▶ in dock header | the bare details triangle is removed; the ⋯ button keeps its aria-label + tooltip |

Codex decision (safest option): the "Fader height" control in the mixer ⋯ menu is kept and now sets the minimum fader height (faders fill the panel above it); default 90 px (= min). Recorded in planning/design/DESIGN-DECISIONS.md with the other three decisions.

## Commits
- 3849d449 CP1 (H1, H3, U1)
- 7fd9a8ac CP2 + CP3 (H2, M1, M2, M7, M6, M3, M4, M5)
- final commit: CP4 (this report, fidelity images, baselines for music rows)

## Tests (real output)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/mixerIdentity.test.ts test/stripSummary.test.ts`: tests 12, pass 12, fail 0. New: "FIX music review H2: the docked mixer shows only whole strips".
- `test/uiLibrary.test.ts`: tests 19, pass 19, fail 0. New: "Notice: one-row warning with icon; dismiss button only with onDismiss, labelled".
- `npm run design:check`: OK. `npm run docs:map:check` was stale after the change → `npm run docs:map` regenerated (committed).
- Full `npm test`: tests 2965, pass 2964, fail 0, skipped 1.
- `npm run build`: ok.
- Harness `ux-music-mix-shot.mjs` (hw.ps1): 1440x900 23/23 PASS; `-1366`: 23/23 PASS. New assertions: notice is the shared Notice, meter + scrub in one row, one output meter, no docked strip crosses the dock's right edge, faders fill the dock (slack ≤ 24 px) with Add group reachable, unlit meter scale, row labels not cut, menu has label/tooltip and no marker, Master dB y == strip dB y, Master meter like strips, M/S + routing inside the viewport, Add buttons not clipped.
- First 1366 run: 23/24 with the fill assertion FAIL (`faderH 97, dockH 478`): the shot showed the faders do fill a short dock; the "≥30 % of dock height" threshold was wrong and was replaced by "no unused space at the bottom" (re-run 23/23 PASS).
- qa:ui: see "qa:ui baselines" below.

## Shots (planning/reports/fidelity/)
music-arrange-{mirage,light,hc}-{1440x900,1366x768}.png, music-mix-{mirage,light,hc}-{1440x900,1366x768}.png; side-by-sides music-arrange.png (MainV3 | app) and music-mix.png (MixerV2 | app).

## Difference table (I read MainV3.png, MixerV2.png and the new shots)
| element | board | app | status |
|---|---|---|---|
| Insert notice | none / shared banner | one-row warning Notice, icon, ✕ | fixed (H1) |
| Meter row | colourful meter, compact row | 12-bar meter + peak dB, slim scrub line in the same row | fixed (H3) |
| LUFS SHORT/INTEGRATED/TP | right of meter row | absent | MISSING: engine sends no loudness data (accepted) |
| Docked strips | whole strips, Master at end | whole strips (4 at 420 px dock), Master after them, snap scroll | fixed (H2) |
| Docked fader height | faders to the bottom | faders fill down to dB / M/S / out, Add row + Tools below | fixed (M1) |
| Docked meters | coloured bars | dim unlit gradient when idle, lit gradient with signal | fixed (M2) |
| Docked row labels | INPUT/EFFECTS/EQ/DYN/SENDS/PAN/OUT | EFFECTS / SENDS / PAN / OUT | fixed (M7); INPUT/EQ/DYN rows do not exist in the narrow strip (no row to label) |
| Docked name position | name chip at bottom | name at top | accepted Flexible (manager) |
| Meter bar heights | spectrum-like | ascending ramp | accepted Flexible (manager) |
| Snapshot A/B | header | absent | MISSING: no snapshot feature (accepted) |
| ▶ in dock header | — | removed; ⋯ labelled | fixed (M6) |
| Mix Master card | meter like strips, M/S, dB row aligned | meter like strips, dB aligned, "⋯" (no M/S) | fixed (M3); Master M/S MISSING: no master mute/solo in the model |
| Mix 1366x768 | all controls visible | dB, M/S, routing, Add buttons visible; Tools row needs a short scroll | fixed (M4); Tools under fold = low |
| Mix bottom | VCAs + loudness | Add group / Add return visible, not clipped | fixed (M5); VCAs/loudness MISSING (accepted) |
| GR / WIDTH / PHASE | per strip | absent | MISSING: no data (accepted) |
| Output meters | one | one (status-bar meter removed) | fixed (U1) |
| Export/estimate chip | studio bar | absent | out of scope: 3451yi2 |

## qa:ui baselines (1366x768@100)
- `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines` (unlocked, 03:42Z) collided with lane B's running harness and FAILED at launch ("The base project did not open", page text = UI library gallery); its rewritten baselines were restored (`restore-baselines: 22 changed, 22 restored`).
- Re-run under the hardware lock (`hw.ps1 check planning/app/checks/qa-ui-harness.mjs --matrix=pr --only=1366x768@100 --update-baselines`) failed the same way in 29 s on the default port 9380 (a stale app from the collided run still answered there). With `--port=9480`: `harness: 203 results, 0 fail, 5 untested` (the 5 untested are the not-present login/live/capture/image/documents surfaces).
- Committed baselines, cause = this task's deliberate change only: music-{mirage,light,hc}-1366x768@100 (meter row with scrub line, no status-bar Output meter; image read and checked). The gallery rows differed by only ~20 bytes (the new `Notice` sample is below the fold at 1366x768), so they were NOT refreshed. All other rewritten rows restored with `node planning/app/restore-baselines.mjs` (40 changed, 40 restored).
- Note for the manager: an orphan Electron on port 9380 may still be running from the collided run; the next qa:ui on the default port may need it closed (or `--port=`).

## Follow-ups / not done
- Mix view 1366x768: "Tools: recorder, metronome, tuner" row needs a short scroll (low).
- Light theme pale knob rings (L3, low) unchanged.
- Re-review: planning/queue/3451yg1b-UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md (exists).

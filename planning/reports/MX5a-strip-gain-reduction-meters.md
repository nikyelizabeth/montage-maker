# MX5a-strip-gain-reduction-meters

Agent: Claude
Result: partial (checkpoints 1 and 2 done; checkpoint 3 done except the harness screenshot)

## What / why
Plumbs the existing native `grDb` atomic of each built-in insert out to the mixer strip. No new DSP, no new audio-thread work.
- Native: `mmdsp::insertGrDb(const InsertParams&)` (Dsp.h) returns the position's gain reduction (dB, <= 0); 0 for an empty or bypassed position, NaN or a positive value maps to 0 (clamp -200). `Controller::takeInsertGr(id)` (RtEngine.h, control thread) reads it for each position of a track. The `meters` event (Main.cpp, existing 10 Hz status cadence, control thread) adds `gr: [dB per position]` to a track entry only when some position is non-zero.
- Protocol: `sanitizeInsertGr` + `MAX_GR_POSITIONS` (audioProtocol.ts): a `gr` array with a positive, non-finite, < -200 or too-long value is refused as a whole. `sanitizeTrackMeters` (trackMeters.ts) calls it; `StripLevel.grDb` is the deepest reduction of the track (0 = none).
- Renderer: `LevelMeter kind="gr"` (Strip.tsx; `MeterKind` + `GR_METER_RANGE_DB` = 24 dB in musicUi.ts), a fourth meter column in the mixer strip (Mixer.tsx `StripMeters`, `data-gr`), CSS grid 3 -> 4 columns and a `k-gr` bar colour from the existing `--warn` token.

## Commits
See git log subject "1.6.10 mixer: MX5a ... (Claude)".

## Tests (real output)
- `npm run build:native` ok (Main.cpp, dsp_test.cpp compiled), then `node --import ./test/ts-hooks.mjs --test test/dspEngine.test.ts`: "native processors: all headless tests pass", pass 1 fail 0 (includes the new MX5a `insertGrDb` checks in dsp_test.cpp: compressor value, 0 bypassed/empty, positive and NaN -> 0).
- `node --import ./test/ts-hooks.mjs --test test/audioProtocolGr.test.ts test/audioProtocol.test.ts`: tests 11, pass 11, fail 0.
- `test/gainReductionMeter.test.tsx`: pass 2 fail 0 (0 dB empty bar; 6 dB = 25%; 40 dB clamped).
- `test/musicUi, musicMixer, trackMeters, mixerFaderLayout, mixerIdentity`: tests 37, pass 37.
- `npm run typecheck`: no errors.
- Full `npm test`: tests 4754, pass 4748, fail 0, skipped 6. `npm run build`: ok.
- `npm run test:native` (full, before my build): one failure `plugin_host_test.cpp:399 event closed/stopped (confirmed by the host)` in the plugin host test; unrelated to this change (the plugin-host exe, not touched), run on prebuilt binaries; not re-run after the rebuild (the run exceeded the Bash limit). Needs a look by whoever owns plugin hosting.

## In-app check
Not run: `planning/app/checks/lib/fresh.mjs` could not find an electron.exe (`spawn ...\Projects\montage-maker\node_modules\electron\dist\electron.exe ENOENT`; the worktree has no `node_modules/electron/dist`). The check script `planning/app/checks/mx5a-gr-meter.mjs` is written and committed; follow-up `queue/3499v02a-MX5a1-gr-meter-harness-shot.md` takes the screenshot. No claim is made about the look of the 4-column meter grid at 1280x800.

## Deviations
- Edited files outside `Owns` (Overlap-ok: yes, needed): `src/shared/trackMeters.ts` (where meters are sanitised), `src/shared/musicUi.ts` (`MeterKind`), `src/renderer/src/styles.css` (4th column, bar colour), `native/audio-service/src/Main.cpp` (emits the status event), `native/audio-service/test/dsp_test.cpp`. New tests `audioProtocolGr.test.ts`, `gainReductionMeter.test.tsx`.
- No project-format change (model.ts untouched); docs/MAP.md not regenerated (no module contract changed).
- Plugin-reported GR is MX5d, not here.
- Uncommitted runner/planning edits that were dirty on entry (CODEX-TASK.md, CODEX-LOG.md, planning/app/checks/*) were left alone.

## Follow-ups
MX5a1-gr-meter-harness-shot (queue/3499v02a). Not done: help page text for the GR meter (no user-facing docs yet; add with the screenshot).

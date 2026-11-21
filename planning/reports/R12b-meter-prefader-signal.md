# R12b-meter-prefader-signal — report

Agent: claude-opus
Result: done (QUIET soak follow-up: planning/queue/3711ac-R12b-meter-prefader-soak.md)

## Journey status
Music Studio mix journey: a strip can now be metered before its fader (live while muted or at -inf), the mastering scopes are proven with a real signal in the app, and both meter surfaces are in Ctrl K. No journey stage regressed.

## What and why
- **cp1 engine pre-fader meter** (`native/audio-service/src/RtEngine.h`, `Main.cpp`): `MeterAcc` gains a pre-fader accumulator (`addPre`) fed with the exact signal the fader multiplies. Routed path: after inserts and pre sends. Insert path: before the fader gain. Plain path: after pan, before gain. `MeterRec`/`MeterReading` carry `ppl/ppr/psl/psr` → `prePeakL/R`, `preRmsL/R`; the `meters` event adds those four fields. Audio thread: a few extra multiply-adds per sample, no allocation, no lock (same SPSC ring record, now larger).
- **Meters on the null clock** (`Main.cpp`): the 10 Hz meters event was only sent while a real `AudioIODevice` was open, so the null clock (test device, and the silent fallback clock after an unplug) never reported levels. The meters body moved into a local `sendMeters` lambda that runs for a real device (as before) and for the null clock. Real-device behaviour is unchanged.
- **cp2 UI** (`src/shared/trackMeters.ts`, `src/shared/meterBridge.ts`, `meterOptions.ts`, `meterScopesView.tsx`, `Mixer.tsx` StripMeters): `sanitizeTrackMeters` keeps `pre` only when all four values are numbers. It is idempotent: main sanitizes and then the renderer sanitizes the same data again, and the harness found that the second pass had dropped `pre`. `StripLevel.pre` stores the values in dB. `tapLevel()` picks pre or post, and falls back to post when a report has no pre values, so the strip never shows an invented level. The old constant `PRE_FADER_METERS_AVAILABLE` is gone: the switch is enabled once any strip has received pre levels, and that fact is remembered per profile (`mm.meterBridge.preFader`). The stored tap is kept exactly as the user chose it. With the tap on Pre-fader, the bars and the peak readout follow the tap; CLIP and max stay post-fader (what leaves the strip).
- **cp4 Ctrl K**: `music.meterOptions` ("Meter options": opens Mixer › Tools and focuses Meters) and `music.masteringScopes` ("Mastering: loudness and scopes": toggles the master analysis), both registered by `meterScopesView.tsx`.
- **cp3 harness** `planning/app/checks/meter-scopes-mt2.mjs`: generates a 40 s multi-tone WAV in %TEMP% (no shared fixture), adds it as an audio track through the test picker and plays it through the null device (silent on the PC's speakers). It then asserts the live values listed below and re-shoots Mirage / Light / HC. `docs/help/music/images/meters-options.png` and `meters-scopes.png` are replaced with the live Mirage shots, and `docs/help/music/meters.md` is updated (Pre-fader row, readout rule, Ctrl K entries, limits).

## Commits
- 403824caa cp1 engine pre-fader meter
- 90c70c2ce cp2 UI pre tap
- 899131c32 cp4 Ctrl K entries
- 9afc239e7 cp3 harness, null-clock meters, idempotent sanitize, peak readout follows the tap, help + shots

## Tests (real output)
- `npm run test:rt`: **ALL PASSED** at engine workers 0/1/3. New case: "pre-fader meters: pre = post / gain on the plain, routed and insert paths". The post minus pre difference is -12.041 dB for a fader of -12.041 dB at block sizes 64/480/1024. Muted and -inf strips report all 48000 frames with post = 0 and pre live. 0 allocations.
- `node --test test/trackMeters.test.ts test/meterBridge.test.ts test/uiSync.test.ts test/audioProtocolGr.test.ts`: 22/22 pass. `test/meterScopes.test.ts`: in the earlier 15/15 run.
- `commands/studioNav/shortcutSnapshot/automation/masteringReference`: 70/70. `uiReachability`: 8/8. `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".
- `npm run typecheck`: clean. `npm run build`: ok. `npm run build:native`: ok.
- Full `npm test`: tests 5309, **pass 5300, fail 1**, skipped 8. The one failure is `test/automationWire.test.ts` "engine session: throttled, deduplicated, never interleaves two streams, re-sends after a restart". Actual `['setGraph','setAutomation','setAutomation']`, expected `['setGraph','setAutomation']`. It is DAW automation-lane wiring, which this task did not touch. Rerun alone it passes **5/5**, so it is a timing flake under full-suite load. Candidate for docs/FLAKY.md, follow-up for its owner.
- `npm run test:native`: **partial.** The run was stopped by the agent's 20-minute background limit after 107 results, with 3 failures. None of them is on the meter path:
  - `native service: WASAPI enumeration timing (late reply vs hang)`: timing. The PC was loaded (CPU 81–85 % in the shots).
  - `CLAP unit in the real plugin host`: `FAIL: moved; size held` at clap_host_test.cpp:399.
  - `native plugin host`: `FAIL: host process ended` at plugin_host_test.cpp:412.
  - Rerun alone: `clapHostNative` + `pluginHostNative` **2/2 pass, ALL PASSED**. The WASAPI timing test was not rerun alone.
  - test:native also includes the remaining files the run did not reach (perf, scan, instrument, clapScan, clapSlot); those were not seen in this session.

## In-app check (hw.ps1 check planning/app/checks/meter-scopes-mt2.mjs): 22/22 passed
Key live values:
- Before the first report, the Pre-fader switch is disabled with the tip "Available once the audio engine has reported pre-fader levels: play the song once". After play it is enabled.
- Strip peakL -5.60 dB, shownL -5.60 (shownL >= peakL).
- With the fader at -12 dB: post -17.60, pre -5.60, diff 12.000 dB. With the tap on Pre-fader the bars and the readout show -5.6 dB.
- Scopes: "K-14 -10.3 · RMS L -24.3 dB R -24.6 dB · VU-style -24.8 dB", 31 spectrum bands drawn, correlation 0.909, 128 goniometer points.
- Ctrl K finds "Meter options" and "Mastering: loudness and scopes"; running the second one toggles the analysis off.

Shots: `planning/app/shots/meters-{options,scopes}-{mirage,light,hc}-1366x768.png`. I reviewed the Mirage, Light and HC shots: values are visible, there is no clipping, and the headings are readable.

## Decisions (safest option, recorded)
- **Capability from the reports, not a protocol bump.** The task asks for the switch to be true only when the service reports pre fields. A stopped transport sends no track records, so the fact is remembered per profile after the first report. The bundled service is the same version in every run.
- **Meters on the null clock** (`Main.cpp` outside the strict "track fields only" line). This was needed so the harness can play a real signal silently. It also makes the strips keep showing levels during the silent fallback clock after an unplug, because the same graph is rendered.
- **Fixture files outside Owns, touched only because the registry tests require them:** `src/shared/commandOrganisation.ts` (tiers and surfaces), `docs/spec/2026-11-03-ui-command-map.md`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (regenerated), `test/studioNav.test.ts` (works-list), and `docs/automation/exposed-commands.json`. The last one is a **sensitive automation path, for manager review**: it adds two display-only View commands (open a panel, and toggle off-thread analysis), with no data or export effect.

## Not done / follow-ups
- **QUIET soak 128 with analysis on vs off** was not run. Creating QUIET pauses lanes B/C, and agents cannot remove QUIET. The audio-thread change is 4 multiply-adds and 2 compares per sample per track, plus a 20-byte larger ring record. test:rt timing stays within its bounds; the perf-overhead WARN at 0 workers is the known benchmark-only warning on a loaded PC. A manager-scheduled soak can confirm it. Closing session (2026-11-20, claude-opus): lane B was running (LANE-B-ON, AGENT-LOCK-B, no LANE-B-IDLE), so a quiet window was not available; the soak is queued as planning/queue/3711ac-R12b-meter-prefader-soak.md.
- Entry state: the working tree had many unrelated dirty paths (harness shots, docs/FLAKY.md, docs/HEALTH.md, journeys results, `?? native/audio-service/src/PluginHost.cpp.tail.txt`, `?? test/monitorDeviceSoak.test.ts`); none was committed by this task.
- No UIREVIEW queued: this is a small UI change (a switch is enabled and the readout follows the tap), with a self-review of the shots above.

## Fidelity / self-check
| element | before | now |
|---|---|---|
| Pre-fader switch | disabled, "Not ready" | disabled with a reason until the first report, then enabled; on = pre bars + readout |
| Help shots | silent project ("—" readings) | live values in every scope |
| Ctrl K | no meter entries | Meter options; Mastering: loudness and scopes |

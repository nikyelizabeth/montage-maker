# R12b-meter-scopes-MT2 — report

Agent: claude-opus
Result: partial (remainder queued: planning/queue/3711ab-R12b-meter-prefader-signal.md)

Journey status: no journey stage regressed. Music mixing gains meter options and master scopes (display only; never changes
sound, project or export). Video-only projects are unaffected: the analysis lives in the audio service, and the new
`audio:loudnessTap` IPC refuses unless the engine is already `ready` (never starts it).

## What / why
Checkpoint 1 — off-RT scopes from the MT1 master tap (commit 1, see git log):
- `native/audio-service/src/MeterScopes.h` (own code): correlation + correlation min, balance, L/R and mid/side RMS over a
  600 ms window (K-meter base), VU-style average (single pole, 99 % at 300 ms, sine-RMS calibrated), peak since last read,
  31 ISO 1/3-octave bands (own radix-2 FFT, Hann, L+R in one complex FFT, 8192 points scaled with the rate, hop N/4,
  300 ms averaging), 128 goniometer points. Allocates only in `prepare()`.
- Fed from the same control-thread drain as `Loudness.h` in `Main.cpp`; carried additively as `loudness.scopes` (protocol
  stays 11). The audio thread is unchanged (still only `MeterTap::write`).
- `src/shared/meterScopes.ts` (`ScopesReading`, `sanitizeScopes`, band table, K offset, labels); `sanitizeLoudness` keeps a
  malformed/absent `scopes` as null without invalidating the loudness reading.

Checkpoint 2 (partial) — mixer meter options + scopes UI + help:
- `src/shared/meterBridge.ts`: modes Peak+RMS / Peak / RMS / VU / K-20 / K-14 / K-12, fall Fast 40 / Medium 20 / Slow 8 dB/s,
  peak hold Off / 1.5 s / 3 s / Until reset, tap post (pre refused until the engine reports it), VU from RMS reports,
  readouts in dB / VU / K units.
- `components/music/meterOptions.ts` (per-profile view preference `mm.meterBridge`, per-strip ballistics hook),
  `components/music/meterScopesView.tsx` (Meters options panel, Scopes box: K-meter, phase bar, balance, mid/side, spectrum,
  goniometer — SVG with theme tokens), `store/meterTap.ts` (IPC), Mixer StripMeters + Tools title, MasteringPanel switch.
- `audio:loudnessTap` main handler + preload bridge (boolean only; ready engine only).
- Help: new `docs/help/music/meters.md`, link from `mastering.md`, README index, COVERAGE row; shots copied to
  `docs/help/music/images/meters-options.png`, `meters-scopes.png`.

Touched modules: audio (MeterScopes.h new, Main.cpp drain/json, CMakeLists test target, README contract), core
(src/shared/meterScopes.ts, meterBridge.ts, audioProtocol.ts LoudnessReading.scopes), services (audioIpc.ts handler), bridge
(preload loudnessTap), ui (Mixer.tsx StripMeters/tools, MasteringPanel.tsx, meterOptions.ts, meterScopesView.tsx,
store/meterTap.ts, styles.css scope rules), tools (build-native.mjs binary list, package.json test:scopes), tests, docs.
Outside the narrow Owns (needed to deliver the goal; Overlap-ok): Main.cpp, CMakeLists.txt, build-native.mjs, package.json,
audioProtocol.ts, audioIpc.ts, preload, Mixer.tsx, MasteringPanel.tsx, styles.css, store/meterTap.ts, loudnessProtocol test,
audioLoudnessNative test, mastering.md, help README, COVERAGE, THIRD-PARTY-AUDIO. docs/MAP.md regenerated.

## Checkpoint 1 fixture table (`npm run test:scopes`, ALL PASSED)

| Case | Value | Got | Expected | Tolerance |
|---|---|---|---|---|
| 1 kHz -20 dBFS in phase, 48 kHz | rmsL / rmsR / mid | -23.010 | -23.010 | ±0.05 |
| same | side | -inf | ≤ -120 | — |
| same | vuL | -23.021 | -23.010 | ±0.1 |
| same | correlation / balance | 1.000 / 0.000 | 1 / 0 | ±0.01 |
| same | band 1 kHz | -23.011 | -23.010 | ±0.5 |
| same | bands 800 Hz / 1.25 kHz | -94.3 / -96.1 | ≤ -83.0 | — |
| same | peakL; gonio max mid; gonio side | -20.000; 0.099; 0.000 | -20; 0.1; 0 | ±0.01; ±0.002; — |
| R inverted | correlation / min | -1.000 / -1.000 | -1 | ±0.01 |
| R inverted | mid; side; band 1 kHz | -278 (≈-inf); -23.010; -23.011 | ≤-120; -23.01; -23.01 | ±0.05/±0.5 |
| R +90° | correlation; mid; side | -0.000; -26.021; -26.021 | 0; -26.021 | ±0.02; ±0.05 |
| L only | balance; correlation | -1.000; none | -1; none | ±0.001 |
| R -6.02 dB | balance; correlation | -0.600; 1.000 | -0.6; 1 | ±0.01 |
| VU step | 300 ms − final; 100 ms − final | -0.087; -2.108 | -0.087; -2.10 | ±0.1; ±0.2 |
| 1 kHz @ 44.1 / 96 / 192 kHz | rmsL; band 1 kHz; correlation | -23.010; -23.011; 1.000 (each) | -23.01; -23.01; 1 | ±0.05; ±0.5; ±0.01 |
| 50 Hz / 10 kHz @ 48 kHz | band | -23.187 / -23.011 | -23.010 | ±0.5 |
| 20 kHz band @ 32 kHz | band | -inf | -inf (above Nyquist) | — |
| silence; reset | correlation/balance none, rms -inf; frames 0 | ok | — | — |
| allocations after prepare (process/read/takePeaks/gonio) | count | 0 | 0 | — |
| cost | 60 s 48 kHz stereo | 0.251 s (0.42 % of one core) | info | — |

RT thread: unchanged code path (the analysis is fed from the control-thread drain), so no RT soak was required ("RT soak when
RT path changes"); MT1's QUIET soak with the tap on stands. Real-service check (`test/native/audioLoudnessNative.test.ts`):
`scopes: rms -26.02/-26.02 vu -26.03 corr 1 bal 0 side null 1k band -26` for a centred -20 dBFS sine after the pan law.

## Tests (actual output)
- `npm run test:scopes`: ALL PASSED (0 failures).
- `node --import ./test/ts-hooks.mjs --test test/native/audioLoudnessNative.test.ts`: tests 1, pass 1.
- `... test/meterScopes.test.ts test/loudnessProtocol.test.ts`: tests 6, pass 6. `... test/meterBridge.test.ts test/meterScopes.test.ts`: tests 10, pass 10.
- `npm run typecheck`: clean. `npm run build:native`: ok. `npm run build`: ok. `npm run ui:inventory`: complete.
- `npm run design:check`: FAILED only on pre-existing files not touched here (src/renderer/src/components/lyricsPanel.tsx 4,
  sourceMonitor.css 1); my one raw font-size was removed.
- Full `npm test`: first run had 1 failure — `repository UI layer allowlist is current` (my `window.api` call in
  MasteringPanel = IPC in a view). Fixed by moving it to `store/meterTap.ts`; that test alone then passed (1/1).
  Full-run totals: tests 5201, pass 5191, fail 2, skipped 8. Failure 2: `native real-time core: all headless tests pass`
  (mm-rt-test multicore/perf timing while the harness + typecheck loaded the PC; trial overheads of +46 % / -44 % show the
  noise). mm-rt-test does not include Main.cpp or MeterScopes.h. Re-run alone: `npm run test:rt` ALL PASSED (median overhead
  +0.33 % / +3.21 %, 0/5 trials over). Not re-run as a whole full suite after the store move (one small renderer edit;
  typecheck clean, the affected test passes).
- CODEX-LOG.md was dirty on entry (other agents' lines); unstaging it was refused, so it is included in the cp2 commit.

## In-app check
`planning/app/checks/meter-scopes-mt2.mjs` (hw.ps1, desktop mode): 11/11 PASS — Tools title names meters; Pre-fader disabled
with "Not ready" tooltip; default Peak+RMS = 2 peak + RMS + GR bars; K-14 = RMS bar + K readout; Peak = peak bars only; hold
off = no hold line; options stored (`{"mode":"peak","ballistics":"slow","hold":"off","tap":"post"}`); scopes switch on (engine
reply), 128 goniometer points from the engine reading, switch off again. Shots: planning/app/shots/meters-scopes-{mirage,light,hc}-1366x768.png,
meters-options-{mirage,light,hc}-1366x768.png. Signal readings in the harness are silent (a fresh project has no audio; the
monitored null test input reached the recorder, peak 0.5, but not the master) — "—" everywhere, which is the honest empty state.

## Self-check (board vs app)
No mockup board exists for meter options/scopes (no planning/designs/concept board names them); compared against the existing
Monitoring/Mastering boxes instead.

| Element | Expected | App | Status |
|---|---|---|---|
| Meters box | same box style as Monitoring/Mastering, help behind (i) | yes | fixed |
| Meter type | 7 choices | pills wrapped in the narrow panel → switched to shared Select | fixed |
| Fall / Peak hold | pills | fit in one row | ok |
| Pre-fader | dark + reason | disabled switch, tooltip "Not ready…" | ok (unfinished, labelled) |
| Scopes box | K-meter, phase, balance, M/S, spectrum, gonio | present; values "—" when silent | ok |
| Explanation text | behind (i), no paragraph | InfoTip | fixed |
| Live values in shots | real signal | silent project | MISSING → follow-up 3711ab cp3 |

## Decisions (Codex decision)
- Pre-fader strip metering NOT faked: deriving pre = post / gain is wrong with mute or a fader at -inf. Needs an audio-thread
  accumulator (RT path, QUIET soak) → follow-up cp1; the switch is disabled with a reason.
- 0 VU = -18 dBFS RMS (EBU R68). K-meters on flat RMS 600 ms. Spectrum shows the mean of L and R band powers (no mono
  cancellation hides a band).
- Options are a per-profile view preference (localStorage), never project data.
- Scopes ride on the MT1 tap; protocol stays 11 (additive field).
- The scopes switch follows the engine's reply (not the meters events), so it is correct even while no audio runs.
- No Ctrl K commands registered yet (src/shared/commands.ts not in this task's Owns) → follow-up cp4.

## Follow-ups
- planning/queue/3711ab-R12b-meter-prefader-signal.md: engine pre-fader meter + RT soak; capability-driven Pre-fader switch;
  real-signal harness + re-shot help images; Ctrl K entries.
- LUFS meter-bridge block stays with the queued 3713e-R12b-mixer-views-meters.

## Platforms
Windows tested. macOS/Linux: plain C++ / shared UI, untested.

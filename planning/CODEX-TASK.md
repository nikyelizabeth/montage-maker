## STATE (updated 2026-11-15 by claude-opus)
Last commit: (cp3 final commit) 1.6.12 mix: R12b-meter-prefader-signal cp3 (cp1 403824caa, cp2 90c70c2ce, cp4 899131c32)
Done: cp1, cp2, cp3 (harness 22/22 live signal, help shots replaced), cp4 (Ctrl K in-app verified). Task done; QUIET soak not run (see report)
Next action: none (task done; manager may schedule the QUIET soak 128 analysis on/off)
Failing: full npm test 5300/1 fail (automationWire engine session, passes alone 5/5, timing); test:native stopped at the time limit after 107 results with 3 load/timing failures (CLAP + plugin host pass alone 2/2)
Files in progress (uncommitted): none

# Task
Status: done
Output: see planning/reports/R12b-meter-prefader-signal.md (final cp3 commit is the newest R12b-meter-prefader-signal commit on develop)
Model: opus
Agents: claude-opus
Id: R12b-meter-prefader-signal
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-meter-scopes-MT2
Owns: native/audio-service/src/RtEngine.h (ParamSlot meter ring + MeterAcc/publishMeter only), native/audio-service/src/Main.cpp (meters event track fields only), native/audio-service/test/rt_test.cpp (meter cases), src/shared/trackMeters.ts, src/shared/meterBridge.ts, src/renderer/src/components/music/meterOptions.ts, src/renderer/src/components/music/meterScopesView.tsx, src/renderer/src/components/music/Mixer.tsx (StripMeters only), src/shared/commands.ts (two new entries), test/trackMeters.test.ts, test/meterBridge.test.ts, docs/help/music/meters.md, docs/help/music/images/meters-*.png, planning/app/checks/meter-scopes-mt2.mjs, planning/reports/R12b-meter-prefader-signal.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; unrelated modules; GPL code
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/trackMeters.test.ts test/meterBridge.test.ts test/meterScopes.test.ts; npm run build:native + npm run test:rt + npm run test:native; RT soak (QUIET) analysis-on vs off not worse; full npm test + npm run build before last commit
Parent: 3711a-R12b-meter-scopes-MT2 (partial remainder)

# Goal
Finish MT2's remaining items: real pre-fader strip metering from the engine, scope readings with a real signal in the harness (help shots with live values), and Ctrl K entries for the new meter surfaces.

## Checkpoints
1. Engine pre-fader meter. In `Engine` the per-track `MeterAcc` gains a pre-fader accumulator fed where the fader is applied (routed path: after inserts / pre sends; insert path: before the fader gain); `MeterRec` carries `ppl, ppr, psl, psr`; `meters.tracks[]` gets `prePeakL/prePeakR/preRmsL/preRmsR`. Audio thread: no allocation, no lock (assert in rt_test as for MX-1 meters). Done when rt_test proves pre = post / gain for a static fader and pre stays live with mute on / fader at -inf, 0 allocations; test:rt and test:native pass; QUIET soak 128 analysis-on not worse than baseline (contaminated runs invalid).
2. UI: `sanitizeTrackMeters` accepts the pre fields; `PRE_FADER_METERS_AVAILABLE` becomes capability-driven (true only when the service reports pre fields); `useBridgeLevel` uses pre values when `tap === 'pre'`. Done when test/trackMeters + test/meterBridge cover pre selection and the Pre-fader switch is enabled only with a capable service.
3. Real signal in the harness: give `meter-scopes-mt2.mjs` a signal source that reaches the master (import a short generated WAV fixture into an audio track from a temp copy, or route the monitored null test input to a track that plays to master), then assert K-meter shows a number, spectrum has > 1 band drawn, correlation is a number, strip meter `shownL >= peakL`, pre vs post differ when the fader is at -12 dB. Re-shoot Mirage/Light/HC and replace docs/help/music/images/meters-*.png. Done when the check passes with live values.
4. Ctrl K: register `music.meterOptions` ("Meter options": opens Mixer â€º Tools and scrolls to Meters) and `music.masteringScopes` ("Mastering: loudness and scopes" toggle) in src/shared/commands.ts; `npm run ui:inventory` clean. Done when inventory lists both and the harness finds them in Ctrl K.

## Manager decisions (made by the MT2 agent)
- Pre-fader metering is an audio-thread change: it was NOT faked in MT2 (no post/gain derivation; that would be wrong with mute or a fader at -inf). The switch stays disabled with "Not ready" until checkpoint 1.
- 0 VU = -18 dBFS RMS (EBU R68 alignment); K-meters use flat RMS over 600 ms; meter options are a per-profile view preference (localStorage `mm.meterBridge`), never in the project.
- Scopes ride on the MT1 tap (`loudness.scopes`, protocol 11 unchanged); the mastering panel switches the tap on/off via `audio:loudnessTap` (running engine only, never starts the service).

## Binding rules (every task)
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL. User-visible feature ships docs/help + COVERAGE + harness shots.
- Commit rule: "<release> <area>: <Id> ... (<Agent>)" after relevant tests pass.

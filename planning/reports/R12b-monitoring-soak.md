# R12b-monitoring-soak — monitor section on song playback + speaker-stage RT soak

Agent: claude-opus
Result: done

## What and why
R12b-monitoring found that Dim, Mute speakers and Mono check only acted on monitored inputs and the AFL/PFL solo bus (`MonitorMix::secGain`), not on song playback, although the help said "Dim lowers the speakers".

- **cp1 Section on the whole speaker signal.** New `MonitorMix::applySection (l, r, n)` (audio thread, no allocation, no lock). It does the mono fold, then applies the ramped section gain (trim x dim, 0 for mute, 0 when the feedback guard tripped with auto-mute on). `Main.cpp` calls it once per chunk on `mixL/mixR`, after the bounce/capture taps, `rec.mixMonitor` and the main-bus monitor pass, and before the device test tone, the plain write / speaker stage and the cue pairs. The main-bus pass in `process()` no longer applies the section, so monitored inputs and the solo bus get it once, not twice. Cues, bounces, captures and exports are not touched. At the default section (gain 1, stereo, nothing ramping) `applySection` returns without touching a sample, so the output stays bit-identical. Not applied during a round-trip measurement.
- **cp2 Real-device RT soak in QUIET**, 3 x 300 s: (a) default map, (b) Sub on Out 3 + bass management 80 Hz + 5 ms Left delay + -3 dB Sub trim, (c) (b) with Dim (-20 dB).

Decisions:
- The device test tone is added after the section, so it is never dimmed or muted. It is a device test, not monitored programme. The help says so.
- Since the trip latches, a tripped feedback guard (auto-mute on) now also mutes playback until the user clears it. The task asked for this ("Feedback auto-mute keeps muting the speakers").
- The -3 dB trim in run (b) was put on the Sub. The task did not say which speaker.

## Touched modules
`native/audio-service/src/MonitorMix.h` (applySection, section removed from the main-bus pass), `Main.cpp` (one call before the device write), `native/audio-service/test/monitor_mix_test.cpp` (Rig runs the section like the engine; new `testSectionOnPlayback`; feedback and solo tests call applySection), `src/shared/monitorSection.ts` (`applyMonitorSection` mirror), `test/monitorSection.test.ts` (parity cases for playback), `test/monitorMix.test.ts` (requires the new test line), `docs/help/music/monitoring.md` (Limits line removed; Speakers bullet says what the three act on), offline help regenerated. No protocol, project-format or automation-id change. Patent: none known.

## Tests (real output)
- `npm run build:native`: ok (Main.cpp, monitor_mix_test.cpp rebuilt).
- Targeted: monitorMix + monitorSection + monitorControl + monitorSpeakers: tests 24, pass 24, fail 0. They include "parity with the C++ section-on-playback cases" and the native "monitor section on song playback (dim / mute / mono), inputs scaled once, default bit-identical": playback 0.3/-0.2 is exact at the default and after returning to the default, 0.03/-0.02 at dim -20 dB, 0/0 when muted, 0.05/0.05 in mono. Input plus playback at gain 0.5 gives 0.35/0.15 (scaled once). A tripped guard mutes playback and clearing it brings playback back. No allocation.
- `test/native/monitorNative.test.ts`: 2/2 pass.
- `npm run test:rt`: ALL PASSED.
- `npm run typecheck`: clean.
- Full `npm test` (once, after the soak): tests 5565, pass 5557, fail 0, skipped 8.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2.

## Soak (verbatim, full log planning/spikes/monitor-soak/monitorSoak-2026-11-16.log)
Spike: `planning/spikes/monitor-soak/monitorSoak.test.ts`. Same synthetic 16-track load as the earlier device soaks, with real `monitorSpeakers` / `monitorSection` requests. QUIET was reached (LANE-B-IDLE + LANE-C-IDLE) before the start.

Device: wasapi-exclusive "Odyssey G95SC (NVIDIA High Definition Audio)" 48000 Hz, 144 frames (the smallest it offers), 2 output channels.

| run | xruns | callback overruns | blocks (expected ~100000) | cpu peak |
|---|---|---|---|---|
| a default | 0 | 0 | 100264 | 11.98 % |
| b staged (Sub/bass 80 Hz/5 ms/-3 dB) | 0 | 0 | 100259 | 11.30 % |
| c staged + dim | 0 | 0 | 100254 | 11.80 % |

`MONSOAK result: PASS` — node test: tests 1, pass 1, fail 0 (912057 ms).

Limits:
- The default output (and the Scarlett Solo) has only 2 outputs. Sub on Out 3 was therefore dropped on the device, and with it bass management (the stage needs a real Sub channel). Runs (b) and (c) still ran the staged path: non-identity map, delay ring, ramped trims, and the section on the whole signal. The LR4 filter cost is covered by the native fixtures, not by this device. No 3+ output device is available here, and no device or hardware setting was changed.
- The soak ran as a direct node command in QUIET. hw.ps1 has no action for a spike test file, and `test-native` would run the whole native suite alongside it and spoil the measurement. Only measurement was done; no setting was changed.

## UI self-review
No UI change (engine behaviour + help text only).

## Commits
- 0929b3fdd cp1 section on playback.
- final commit: soak spike + log, report, log line, task done.

## Follow-ups
None. A bass-management soak on a 3+ output interface can reuse the spike script if the owner gets one.

## Manager: delete
- planning/QUIET (contains FINISHED).

## Re-run 2026-11-20 (claude-opus)
The task was promoted again with `Status: ready` and no STATE block. Nothing was redone, because cp1 (0929b3fdd) and cp2 (981116c67) were already verified. The manager's 04:10 UTC decision (defer cp2 to the owner) arrived while I was waiting for QUIET. No device run happened this session. Re-validation of the committed code: typecheck clean; test:native 128/126/0 fail/2 skip; monitor targeted 26/26 pass; full npm test 6424/6412 pass/1 fail/11 skip. The one failure was the registry tag on my uncommitted duplicate check script; I tagged it and checkRegistry passes 2/2. npm run build ok.
Manager: delete (uncommitted duplicates written before I found 981116c67): test/monitorDeviceSoak.test.ts, planning/app/checks/r12b-monitor-soak.mjs, planning/queue-hold/R12b-monitoring-soak-cp2-owner.md (marked Status: done / superseded), planning/QUIET (released by manager).

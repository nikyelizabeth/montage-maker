# QA-1.6.7k (continuation of QA-1.6.7b)
Agent: Claude
Result: done (checkpoints 1-7 done; no critical/high open)

## CP1 tempo-change MIDI record + play: PASS
Unit level (no new code):
- `test/midiRecording.test.ts` + `midiClock.test.ts` + `midiTakePlacement.test.ts`: 23/23 pass. Includes "tempo changes use canonical inverse mapping" and "mapped native input samples feed the canonical tempo map" (120 -> 60 bpm at tick 480; tick 960 <-> sample exact round trip).
- `test/midiData.test.ts` + `timebase.test.ts`: 30/30 pass. Includes ARCH-2 projection stable across tempo changes, tempo-change-at-bar-5 and ramp fixtures round trip, tempo edits never move video frames.
Playback-side note: MIDI render is unavailable by design in this release; play-through uses the same TempoMap projection that the tests above cover.

## CP2 lock/unlock recovery of a MIDI take: PASS
Via `planning/hw.ps1 check` (isolated profile under %TEMP%):
- `claude-midi-record.mjs`: 15/15. Part 2 (PIN + encryption profile): lock with live take (lock call 63 ms) -> unlock ok -> capture phase `finished` (not recording, no resume), journal `.mmmidi` on disk, no plaintext MIDI/JSON note data in journals.
- `claude-midi-recovery.mjs`: 10/10. Finished take recovered after reopen: notice shown, place adds exactly one clip, notice cleared, journal kept.
Hardware unverified: real device unplug during record.

## CP3 PQ-1 crash diagnostics: PASS
`node --import ./test/ts-hooks.mjs --test test/crashSetup.test.ts test/crashNotice.test.ts test/diagnosticsSafety.test.ts`: tests 7, pass 7, fail 0.
- Local report: unclean exit reported once at next start; marker holds only a flag and a time.
- Redaction: startDiagnostics logs uncaught errors and process-gone content-free; protected-profile disk scan finds no plaintext names or paths in logs/bundle.
- Zero network: diagnostics modules import no network API and name no URL scheme; never uploads.
- Native dumps only for ordinary data folders (not vault/protected).

## CP4 real-workload benchmark: PASS (taken from QA-1.6.7i run, commit 0051c49, not re-run)
Source: `docs/benchmarks/daw-1.6.6-soak.md` (regenerated in 0051c49 on 1.6.7 develop; the DAW path is unchanged between 1.6.6 and 1.6.7). Real JUCE service, eight synth sine tracks, all eight built-in processors, 610 s per scenario, i9-10900K, 20 logical CPUs.
- Real WASAPI output (Odyssey G95SC, 48 kHz, 480 frames): native CPU 2.85% of one core, runner 0.73%; native peak private 17.01 MiB, runner peak RSS 77.01 MiB; growth after 60 s 0.07 / 7.29 MiB; callback load mean 1.66%, peak 10.24%; xruns 0, overruns 0.
- Four-input encrypted capture + 8 tracks (manual null clock): native CPU 10.09%, runner 3.94%; peak private 49.71 MiB, RSS 129.68 MiB; growth 0.64 / 23.50 MiB (bound 64); 29295616 frames per input saved, 0 lost; xruns/overruns 0 (null clock, not a scheduling result).
- No budget failures. Limits: one run per workload, one machine; real 4-channel input hardware untested (hardware unverified).

## CP5 hw.ps1 test-native: PASS
`powershell -File planning/hw.ps1 test-native`: tests 48, pass 48, fail 0, cancelled 0, skipped 0 (38.6 s). Includes real WASAPI device open 44.1/48 kHz, MIDI input/output, instrument host, protected media, pipe ACL.

## CP6 claude-midi-record-stall.mjs race fix: PASS
Harness-only change: `select test MIDI input` now polls (refresh `midi.devices()` then `selectInputs`) until `ok`, up to 20 s. `hw.ps1 check` x3: 12/12, 12/12, 12/12. docs/FLAKY.md updated (fixed entry; original failure kept in the log).

## CP7 QA-1.6.7 header: see reports/QA-1.6.7.md (updated in this commit)

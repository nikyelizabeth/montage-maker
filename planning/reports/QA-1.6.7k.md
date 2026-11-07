# QA-1.6.7k (continuation of QA-1.6.7b)
Agent: Claude
Result: partial (checkpoints 1-2 of 7 done)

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

## Remaining: CP3-CP7 (see STATE in CODEX-TASK.md)

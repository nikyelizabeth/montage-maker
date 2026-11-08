## STATE (updated 2026-11-08 by Claude)
Last commit: (this commit) 1.6.9 DAW: DAW-D16c cp2-4 native freeze fixture, derive atomicity tests, help, MAP
Done: cp1-cp4 (task DONE; report planning/reports/DAW-D16c.md)
Next action: none (DAW-D17 Export Stems is the next queued task).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D16c
Release: 1.6.9
Lane: A
Size: medium
Depends: DAW-D16
Owns: src/renderer/src/components/music (Mixer frozen badge), test/native, test/, docs/help
Must-not-touch: native/third_party, src/main/audioPlaybackIpc.ts live path

## Goal
Remainder of DAW-D16 after the frozen link + Unfreeze (commit of DAW-D16 cp1). Visual target: planning/designs/concept/INDEX.md (MixerV2 frozen badge).

## Checkpoints
1. MixerV2 strip shows a "Frozen" badge for any track with `frozen` set, plus an Unfreeze action reusing `unfreezeCommands`; register in the shared registries/Ctrl K and the UI-FEATURE-INVENTORY. Done when: harness check under planning/app/checks shows the badge in the Mixer and Unfreeze restores the strip; screenshot saved.
2. Real engine fixture: a test under test/native renders a MIDI track via the real native offline instrument path, applies Freeze, saves/reopens, then Unfreeze; asserts the bounced WAV is non-silent and the section is exactly the pre-freeze section. Done when: `npm run test:native` (via planning/hw.ps1) passes with the new test.
3. Crash/ENOSPC atomicity for the instrument-bounce derive job: ENOSPC (spaceProblem) and an engine crash leave no file in derived-audio and no project change (cancel is already covered by test/derivedAudio.test.ts). Done when: tests in test/derivedAudio.test.ts pass.
4. Help page for Freeze/Unfreeze and the feature inventory updated; MAP refreshed.

## Manager decisions (already made)
- Frozen state is stored as `track.frozen = { audioTrackId, clipId }` on the instrument track, set by the `setFrozen` command inside the one Freeze batch.
- Unfreeze removes the stand-in audio track (one undo step) and unmutes; the source entry stays in `sources` until the derived-audio sweep.
- Export Stems tab (ExportV2) belongs to DAW-D17, not here.

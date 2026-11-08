# DAW-CARRY-4 report
Agent: Claude
Result: partial (follow-up queue/3436fb-DAW-CARRY-4b-derived-audio-harness-and-comp-handoffs.md)

## What
Audit: `deriveAudio`, `planDerived`, `derivedCommands`, `reverseWav` existed and were wired only for instrument freeze/bounce. Audio clip reverse/consolidate/bounce was not reachable.
Added: `audio:derive:clips` IPC (validated op, ids, refs; shares `deriveFromPlan` with the instrument bounce; refuses protected sources without a protection domain), preload `audio.derive.clips`, Inspector buttons (`DerivedAudioActions.tsx`) that apply `derivedCommands` as one undo step and refuse if the project changed meanwhile. Help text in docs/help/music/basics.md.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/derivedAudio.test.ts`: 5 pass, 0 fail.
- `planning/hw.ps1 test-native test/native/audioRenderNative.test.ts`: 62 pass, 0 fail, including the new CARRY-4 real-engine test (reverse = exact time reverse of the plan render; consolidate and bounce = plan render; encrypted output decrypts to the plain bytes; folder holds only the encrypted file).
- Full `npm test` and `npm run build` NOT run in this session (follow-up is the last step of the task).

## Not done (in the follow-up)
In-app harness check and screenshot, cancel/ENOSPC through the IPC, 3436e hand-offs (comp clamp, Clear comp, protected comp decode). The buttons are not yet verified in the running app.

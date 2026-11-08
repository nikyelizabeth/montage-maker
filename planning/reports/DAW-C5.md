Task: DAW-C5 · Result: partial (all code, tests and commit done; the in-app force-quit check was not run)

Summary copy of planning/REPORT.md. Commit fffebd6 "1.6.6 DAW recording: DAW-C5 crash-safe recording capture and recovery".

Changes: new `src/main/recordingStore.ts` (journal + fsynced checksummed records, AES-GCM with the vault key when protected, recovery scan/keep/discard); native `recPull` pull queue (`Main.cpp`, rebuilt); `recPull` in `audioProtocol.ts`; `RecordingSession` capture pump; IPC `audio:rec:{recoverable,keep,discard}`, preload, recovery banner in `RecordInputs.tsx`; docs note in `DAW-AUDIO-SERVICE.md`; tests `recordingStore.test.ts`, `fixtures/recKillChild.mjs`, 3 in `native/audioRecordingNative.test.ts`.

Checks: typecheck clean; recordingStore 6/6; native recording 8/8; `npm test` 2085 tests, 2084 pass, 0 fail, 1 skipped; `npm run build` ok.

Deviations: main writes the file (keys stay in main), not the service; recording is now on with the musicStudio flag; recovered takes kept as WAVs, not clips (DAW-C3); lock policy is DAW-C9; HANDOFF/CHECKLIST not updated; in-app force-quit check not run (no input device reachable from the UI).

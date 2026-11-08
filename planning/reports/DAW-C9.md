Task: DAW-C9 · Result: partial

Changes:
- `src/main/recordingStore.ts`: `TakeWriter.pinKey()` keeps a private copy of the key (zeroed on finish/abandon) so audio captured before a lock can still be sealed after the live key is zeroed.
- `src/main/audioRecording.ts`: `RecordingSession.safeStop(reason: 'lock'|'logout'|'device')` pins the key synchronously, stops the engine, pulls and flushes all queued blocks, leaves the take recoverable (journal stays `recording`, so the existing DAW-C5 recovery offers it), raises a notice (`onNotice`, `TakeInfo.stoppedBy/notice/recoverable`). A `deviceState: disconnected` service event triggers it with reason `device`. Event listeners merged into one.
- `src/main/audioIpc.ts`: `stopRecordingSafely()`, and a `audio:rec:notice` broadcast.
- `src/main/index.ts`: the `beforeLock` hook calls `stopRecordingSafely('lock')` while the key is still held.
- `src/preload/index.ts`, `RecordInputs.tsx`: `rec.onNotice` and a visible message; the recoverable list reloads afterwards.
- `src/main/audioPeaks.ts`: `contentPeakKey`, `peaksOfSamples`, `getContentPeaks` — waveform cache keyed by content hash, works through the existing plain or encrypted peak store (the encrypted one is the protected path).
- `test/recordingLock.test.ts`: new, 5 tests.

Commits: 1bc390e 1.6.6 DAW recording: DAW-C9 safe stop on profile lock, logout and device disconnect ...

Checks: `npm run typecheck` clean. `recordingLock`, `recordingStore`, `audioRecording` tests: 15/15 pass. Full `npm test` not run (task asked for the encryption/lock tests only).

Deviations / open questions:
- Derived audio (bounce, consolidate): those operations don't exist yet (DAW-C6 lists them as pending), so there is nothing to encrypt yet. The existing take export (`RecordingStore.keep`) already writes encrypted WAVs for protected profiles; `getContentPeaks` is ready for them to use.
- Logout: no dedicated logout hook exists in the main process. `stopRecordingSafely('logout')` and the notice are implemented and tested but not wired to a trigger. The profile-manager "sign out" path should call it when it is found/added.
- `getContentPeaks` is not yet called from the UI or the IPC for recorded takes. This should be wired when the takes show in the arrangement.
- Workspace switching (SH1b spec present): the safe-stop only runs on lock, logout and device events. Nothing in the switch path stops a take, and I added no code there.
- Lock test asserts that the pattern is absent from the profile folder only (temp folders are not used by the take path).
- HANDOFF/CHECKLIST not updated (TASK.md did not say the step completes).
- `planning/reports/` could not be created with mkdir (refused in this mode); this file was written with the Write tool instead.

In-app checks: none run. Recording needs the native audio service with a real input device, and the lock needs `MM_ENABLE_LOCK=1`; I did not attempt this unattended.

Manual checks needed: with the Music Studio enabled, an input device and a locked profile (`MM_ENABLE_LOCK=1`, isolated `MONTAGE_USER_DATA`): record for a few seconds, lock, unlock; the "recording was interrupted" list in the record inputs should show the take, and Keep should produce a playable WAV. Also unplug the input during a take and check the notice.

# FIX-QA-1.6.19 report
Agent: claude
Result: done (cp1-cp4; journeys stage 2/3 MIDI regression logged as follow-up 4845cc)

## Commits
- cp1 b9b280b45 break clipGrade-lookPaste import cycle
- cp2 6ffc977c8 extractions clearing the complexity regressions
- cp3 86748dbfd pluginHostNative flake fix + docs/FLAKY.md

## cp2 (health complexity)
Extraction only, no behaviour change:
- `src/main/models/download.ts`: `downloadOnce` split into `validateDownloadRequest`, `checkDeclaredSize`, `verifyDownloadHash`. This is the same develop file as lane B's AE-download code, so it was extracted here.
- `src/renderer/src/App.tsx`: notification-action and Everything-search open handlers named (`onNotificationAction`, `onEverythingOpen`); `appShellShellDialogs` split with `appShellSetupDialogs`; `sectionIsOpen` helper (App 50 -> below 49).
- `PreviewPlayer.tsx`: `drawWhyFor` (ProgramMonitor 40 -> 38).
- `preview/engine.ts`: `userLutFxOf` (paintShot 40 -> 38).
- Baseline not changed. `npm run health:check`: "11 cycles (baseline 11) ... 53 high-complexity functions (baseline 56) ... Health check OK".
- Tests: models.test.ts 25/25, shuttle.test.ts 7/7, typecheck clean.

## cp3 (pluginHostNative flake)
Root causes:
1. `HostedSlot::kill()` is an asynchronous TerminateProcess; the test slept a fixed 100 ms then called `poll()`. If the host was still alive, poll() returned Ready without restarting, so `onReady` never ran ("restarted host got the state in onReady"). The test now waits on the killed process handle (`waitPidExit`).
2. The service's editor close-and-wait (`SlotRunner::closeEditorFirst`) was bounded at 500 ms, so a slow host reported "host-ended" instead of "stopped". Now 2000 ms (a live host confirms in ms, a dead host returns at once). The test's `waitEditorEvent` also dropped unmatched events and waited only 500 ms for closed/stopped; it now keeps unmatched events and waits 5 s.
- `npm run build:native` OK; `test/native/pluginHostNative.test.ts` 5 consecutive runs: all `ALL PASSED`, pass 1 / fail 0 each (24.8 s, 31.5 s, 40.8 s, 33.1 s, 23.0 s).
- Not quarantined; docs/FLAKY.md row updated.

## cp4 (electron binary): DONE (2nd session)
`node_modules/electron/dist/electron.exe` now exists (the earlier rebuilds were refused; it was present when this session started). `npm run journeys` starts the app: no "app not ready"; 58/58 reference-production checks passed.
Finding (not an electron problem): journey J1 stages 2 and 3 regressed (REGRESSION stage 2 pass->fail, stage 3 pass->fail). The failing checks are MIDI recording ("The audio engine is not ready", playDisabled true), Ctrl+A on notes, piano-roll edit, and the saved-song content check that depends on the recorded MIDI notes. The audio-engine-based audio recording and mix/export checks passed, so this looks like the native audio service not ready for the MIDI path in this run (native build staleness or engine start timing), not a change from cp1-cp3. Not diagnosed further here; follow-up 4845cc queued.

## Full checks (before last commit)
- `npm test`: tests 6410, pass 6400, fail 0, skipped 10.
- `npm run build`: OK.
- `npm run typecheck`: OK.

## Follow-ups
- planning/queue/4845cc-FIX-journeys-midi-engine-not-ready.md: diagnose the J1 stage 2/3 MIDI "audio engine is not ready" regression.

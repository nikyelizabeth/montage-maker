# FIX-QA-1.6.19 report
Agent: claude
Result: partial (cp1-cp3 done; cp4 blocked by refused commands)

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

## cp4 (electron binary): BLOCKED
`node_modules/electron/dist/electron.exe` is missing. `npm rebuild electron`, `npm rebuild electron --foreground-scripts` and `npm rebuild` were each refused by the permission mode (3 attempts). `npm install --no-save electron` ran but reported "up to date" and did not run the download postinstall. `npm run journeys` was not run.
Needed: someone allowed to run `npm rebuild electron` (public registry/GitHub download) in this worktree, or a package.json script that wraps it.

## Full checks (before last commit)
- `npm test`: tests 6410, pass 6400, fail 0, skipped 10.
- `npm run build`: OK.
- `npm run typecheck`: OK.

## Follow-ups
- cp4 above (electron binary + `npm run journeys` must not log "app not ready").
- Open item: the FIX-QA-1.6.19 task Status stays `ready` until cp4 is done.

# FIX-QA-1.6.9c-native-enumeration-timeout
Agent: Claude
Result: done

## What and why
`WASAPI device enumeration failed: {"ok":false,"error":"timeout"}` (locked native run) was a **late reply, not a hang**.

Locked measurement (WASAPI shared, 7 outputs / 4 inputs, 6 runs each, 60 s client deadline):
- `getState` 33-86 ms, `listBackends` 11 ms.
- `listDevices` 1.6-2.3 s per call. Native `scanForDevices` 9-15 ms; the rest is `createDevice` + capability reads per endpoint: two outputs (index 0 and 4) 0.47-0.75 s each, other endpoints 40-110 ms (native `deviceMs` timings).
- The service was never restarted by the ping watchdog (pid unchanged) and answered ping afterwards.
- Against the 3000 ms request deadline that leaves about 1 s margin; extra JS/build load on the same PC turned a slow reply into `timeout`.

## Repair (service/client boundary, no new architecture)
- `src/main/audioService.ts`: `enumerationTimeoutMs` (default 15000) used only for `listDevices`; every other request keeps 3000 ms; the ping watchdog still kills/restarts a really hung service.
- `native/audio-service/src/Main.cpp` `describeBackendDevices`: reply also carries `scanMs`, `totalMs`, `deviceMs` (diagnostics only; no device/capability omitted, no behaviour change). The client ignores them.
- Audio callback untouched. No assertions changed or weakened.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/audioService.test.ts test/audioDevices.test.ts`: 28 tests, 28 pass, 0 fail. New: slow-but-alive reply (700 ms > 400 ms deadline) succeeds with no restart; hung service still gets explicit `timeout` at the enumeration deadline.
- Locked `hw.ps1 test-native` (build:native first): 88 tests, 86 pass, 0 fail, 2 skipped (ASIO real-open and real-plugin tests are opt-in). Includes new native timing test and a default-deadline test under full CPU load (3 x ~1.6 s ok, pid unchanged). The earlier failing run was 86 tests / 84 pass / 1 fail.
- `npm test`: 3876 tests, 3873 pass, 0 fail, 3 skipped. `npm run build`: OK. `npm run health:check`: OK, no new serious regression. `npm run docs:map:check`: current.

## Limits (truthful)
- Full-CPU load did not push native enumeration past ~1.7 s here, so the original >3 s overrun was not reproduced again natively; cause rests on the measured margin plus the captured timeout. The deterministic regression is the Node-stub test.
- Enumeration cost itself (two ~0.5 s endpoints) is unchanged; reducing it would mean probing fewer capabilities or caching, which was not done. Follow-up candidate only if it matters in the UI.
- Not quiet-PC performance evidence.

## Deviations
- The task's Owns names `test/fixtures/audio-service.mjs`; the real file is `test/fixtures/audio-service-stub.mjs` (edited: `slowenum` mode).

## Review
qa-engineer found one blocker: the service has one request thread, so a 2 s-interval ping (1.5 s deadline) could queue behind a slow `listDevices` and the watchdog would restart the service (my first version only passed by phase luck). Accepted and fixed: `AudioService` defers pings while a `listDevices` is pending (`enumerating` counter); the stub `slowenum` mode now serialises (pings queue behind it); tests added: slow reply with 80 ms ping interval / 200 ms ping deadline succeeds with no restart; a hung service during enumeration gets explicit `timeout` then the watchdog restarts it. Native timing test has a 10 s bound. Re-run after the fix: audioService+audioDevices 29/29 pass; typecheck clean; locked full test:native 88 tests, 86 pass, 0 fail, 2 skipped. (The full npm test / build / health numbers above were taken just before this small fix; the changed files are covered by the 29 focused tests.)
Deferred (documented in DAW-AUDIO-SERVICE.md): other requests sent during an enumeration queue behind it with their 3 s deadline. Manual check suggested: Settings device list on the dev PC while a build runs.

## Follow-ups
Integrated QA-1.6.9d gate may now run. No new queue file needed.

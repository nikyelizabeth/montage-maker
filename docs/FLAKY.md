# Flaky-test register

Investigate on first observation; target repair within one release. **Never quarantine security, data-integrity, encryption, project-recovery or recording-safety tests.** Preserve logs and actual failures; isolated rerun alone never erases a full-suite failure.

| Test / fixture | First observed | Failure evidence | Owner | Root cause | Fix / target | Validation |
|---|---|---|---|---|---|---|
| `test/audioProtected.test.ts` (protected data: never quarantined) | 2026-11-06 D3e (12:01 PT) | Full JS run: 1 fail in this file; isolated 4/4 and an unchanged full retry passed. Also seen at D8a (row below): failure after assertions, EPERM removing an owned TEMP directory. Isolated rerun on this PC (MT-code-health-flaky, 4/4, 443 ms). | Audio lifecycle/QA maintainers | NOT proven; leading hypothesis (code read, not reproduced): the tests `rmSync` their work directory in `finally` while an `EncryptedReader` file handle (tests 3/4: `reader` is never awaited-closed, it relies on the stream closing it) or the peaks `rm(...).catch(()=>{})` stale-entry cleanup in `src/main/audioPeaks.ts` is still in flight; on Windows, under full-suite CPU load plus AV/indexer scans of fresh files, that gives EPERM/EBUSY or a leftover stale file (`readdirSync(plainDir).length === 1`). | Lane A task `3424a` (src/main + test bodies are outside this lane): await `reader.close()`/stream `close` before cleanup, `rmSync(..., { maxRetries, retryDelay })`, assertion messages that print the directory listing. Assertions themselves are NOT weakened. | After 3424a: audioProtected run 20x sequentially and once under load (`npm test`); this row stays open until a clean full run series. |
| Native `test/native/audioServiceNative.test.ts` WASAPI device-list assertion | 2026-11-06 D3c (08:27 PT) | Full native suite 44/45 once on the device-list assertion (`ctl.devices('wasapi-shared')` / `assert.ok(l.ok)` area); isolated test and unchanged full rerun passed 45/45 with the real Odyssey output. Repeated 45/46 at D8a (device open `assert(l.ok)`). | Native audio/QA maintainers | NOT proven; leading hypothesis (not reproduced here): `describeBackendDevices` (`native/audio-service/src/Main.cpp` ~L888) creates a fresh WASAPI type and calls `scanForDevices()` once; Windows endpoint enumeration can fail or return an empty/partial list while another process (the other lane's native/RT test, the app, or a monitor/Bluetooth endpoint re-enumerating) holds or is changing the endpoint. Two concurrent native runs were possible before `planning/hw.ps1` existed; lane B now always uses the hardware lock. | Lane A task `3424a`: when a scan returns an error or zero outputs, rescan once after ~200 ms in the service (genuine "no device" still reports no device), and make the test print the full reply and the device list on failure. Do not weaken the assertions. | If it recurs while serialised through `hw.ps1`, capture the failing reply (kept by the new message) and reopen. |
| recordingLock actual-security privacy scan vs atomic vault rename |2026-11-06 D8b| FullJS2279pass/1fail/1skip: files(root) stat of vault.json.<pid>.tmp raised ENOENT after readdir while lock's queued persistence renamed it. | Recording/security QA maintainers | Test awaited recording safeStop but not lock's separate serial persistence; source lock() queues persist asynchronously. | Await existing __settled() before stable privacy enumeration; immediate key revocation, frame sealing/recovery and all-files plaintext scan remain asserted, no ignore/retry/quarantine. | Focused/full final outputs in D8b report. |
| JS audioProtected file-level exit/audioPump TEMP cleanup; native device open |2026-11-06 D8a| Initial full JS2278pass/2fail/1skip: protected test process failed after its assertions; refused pump cleanup EPERM on owned TEMP directory. Initial native45/46 failed device open assert(l.ok). Logs retained under planning/logs/DAW-D8a-*. | Audio lifecycle/QA maintainers | Not established. Earlier overlapping validation may contribute to device contention; no environment-only conclusion. | Sequential reproduction/lifecycle cleanup diagnostic before1.6.7 QA, queued3424v6; no quarantine. | Focused protected/pump17/17; complete JS rerun2280pass/0fail/1skip. Native rerun recorded in D8a report. Initial failures remain evidence. |
| audioPump refused-chunk cleanup EPERM (resolves the pump half of the D8a row above) |2026-11-06 D8a| `rmSync` of the owned TEMP dir after `pump: a refused chunk fails the load...` raised EPERM despite 5x100 ms retries. | Audio lifecycle maintainers | `decodeToStereo` `finally` called `child.kill()` (asynchronous) and returned without waiting for the process to close, so `gen.return()`/abort/error returned while ffmpeg still held the input file open; Windows refuses deleting an open file. | `await exited` after the kill in `src/main/audioDecode.ts`; no sleeps, retries or test changes. | New test `decode: gen.return() resolves only after ffmpeg has exited` failed with the same EPERM before the fix (1/1) and passes after; audioPump 30/30, audioStream/audioPump/audioProtected 34/34. Native `assert(l.ok)` half of the D8a row remains open (not reproducible without the hardware lock; see QA-audio-lifecycle-reproduction report). |
| JS audioProtected file-level exit `0xC0000005` (MT-F1, resolves the D8a/MT row above) |2026-11-06 MT| ~1 run in 30-125 sequential runs (19/30, 4/80, 106+141/250): subtests 1-3 ok, the file process dies with exit 3221225477 (access violation) while the peaks-worker subtest runs; no assertion failure, no stderr. | Audio lifecycle/QA maintainers | `getPeaks` force-called `worker.terminate()` in `finally` on every path, immediately after the idle peaks worker posted its result; terminating a worker thread right then crashed the node process intermittently on Windows. Not the test's TEMP/TMP mutation (disabled in an A/B run: still 2/250 failures), not AV/cleanup, not detached transfer buffers (decode chunks are fresh arrays). | `getPeaks` now sends `{op:'close'}`; the worker closes its port and exits by itself, awaited via the `exit` event. `terminate()` remains only for error/abort paths. Test and assertions unchanged. | Before: 3 reproductions above. After: 400/400 (subtests 3+4) and 30/30 (full file) via `npm run test:repeat`; full `npm test` 2302 pass/0 fail/1 skip; typecheck clean. |
| App harness `fresh.mjs` music-open session probe after unsupported future-message fixture |2026-11-06 D5 | One run timed out comparing `getSession().filePath` after the visible known controller project had loaded; full subsequent run passed29/29 incl actual save/reopen. The temporary200ms project-lock assertion also ran before async lock completion; replaced with condition polling and all privacy assertions retained. | App-harness/recovery maintainers | Session-probe cause not established; source audit confirms1s autosave debounce and swallowed IPC error remain existing behavior. No production data-loss inference from the helper timeout alone. | Diagnose probe/session ordering in queued1.6.7 RH-1/recovery QA; no quarantine or UI-only substitute for durable persistence proof. | Final D5 exact same open/save/reopen29/29; protected1109events/SysEx/unknown data and84file marker scan pass; final full2279pass/1skip. Prior failed probe retained in D5 report. |
| qa:ui harness `launch 1920x1080@150` ("The base project did not open") | 2026-11-08 QA-1.6.8 | Full pr matrix: harness row failed (high). Isolated rerun `npm run qa:ui -- --only=1920x1080@150`: launched and ran all 164 rows with no launch failure (twice). | Harness maintainers | Not proven; app opened the project fine alone, so most likely load/timing in the long full-matrix run (project open after ~13 min of app restarts), not an app bug. | New `--only=<size>@<scale>` option to reproduce a single combo; if it recurs in a full run, capture the open error. No UI/app change. **Harness settle (STAB-flaky-native-journeys, 2026-11-22):** `planning/app/checks/lib/fresh.mjs` waits for File/Menu chrome, retries File > Open once, prints both attempts in the error. Focused `hw.ps1 check planning/app/checks/stab-fresh-open.mjs`: 3/3. Reopen only if a full pr/nightly still fails open after this helper. | 2 isolated passes + stab-fresh-open 3/3 (2026-11-22). |
| Native `audioServiceNative.test.ts:77` `ctl.devices('wasapi-shared')` not ok (recurrence of the PQ-8 note below) | 2026-11-09 NATIVE-rt-thread-priority-and-stall-fix | Full `test:native`: 71 tests, 70 pass, 1 fail at `assert.ok(l.ok)` (the WASAPI device list request returned an error). Immediate rerun of the file: 5/5 pass, real "Odyssey G95SC" opened at 44.1/48 kHz x 256/512. | Native audio maintainers | Not established. Common factor with the PQ-8 occurrence: first enumeration in a freshly started service while other device-using processes run; JUCE's WASAPI scan creates a device per endpoint, which may fail transiently. | Assertion now prints `WASAPI device enumeration failed: ${JSON.stringify(l)}` (timeout path diagnosed in FIX-QA-1.6.9c). **STAB-flaky-native-journeys (2026-11-22):** not reproduced under `hw.ps1 test-native` (0 fail). Remaining service-side settle stays lane A if timeout/`ok:false` returns. No quarantine. | 5/5 earlier rerun; STAB locked run 0 fail; not cleared historically. |
| qa:ui harness `launch 1366x768@150` (nightly matrix, sharded) | 2026-11-10 (QA-all-themes-sweep-now) | 2 of 4 full nightly runs: high "The base project did not open" / "The project did not open: ...qa-ui.montage.json: {"how":{"menu":true,"open":false,...}}"; the whole 1366x768@150 combo is then missing (2449 instead of 2872 checks). Rerun `npm run qa:ui -- --matrix=nightly --only=1366x768@150`: 428 pass, 0 fail. | Claude | Suspected: File > Open of the fixture project races app start when 4 shards launch together (only the @150 shard, 1366 window); unproven | **Done in harness (STAB-flaky-native-journeys):** `fresh.mjs` `waitMenuReady` + one File > Open retry with attempt dump (3462hb cp1 intent). No product change. Next nightly must still show the 1366x768@150 combo; reopen if open fails after the retry. | Not quarantined; stab-fresh-open 3/3 (2026-11-22); nightly combo presence still the gate |
| Native `test/native/clapHostNative.test.ts` CLAP editor "moved; size held" | 2026-11-18 QA-1.6.13 | Full `test:native` 128 tests / pass 125 / fail 1 / skipped 2: `FAIL: moved; size held (plugin cannot resize)` at `clap_host_test.cpp:399`. Fail path logged shown rect `120,140 336x216` then moved `300,200 336x239`. Isolated rerun of the same file: pass 1/1 (shown already `336x239`, move held). | Native plugin/QA maintainers | NOT proven; leading hypothesis: Win32 host chrome height not settled on first show (216 vs 239) so the post-move size-held check sees a height change that is chrome layout, not plugin resize. Gain/latency/state/crash/sandbox/events all passed in the failing run. | Capture shown+moved rects in the assertion message (already present); later FIX-QA-1.6.19* added stable-rect wait + kill wait + show-ack diag. **STAB-flaky-native-journeys (2026-11-22):** not reproduced under `hw.ps1 test-native` (129 tests / 122 pass / 0 fail / 7 skipped). Native C++ further settle is outside lane-B Owns — lane-A FIX filed in report if parallel-load flake returns. No quarantine. | Isolated 1/1 pass; STAB locked run 0 fail; first full-suite failure retained. |

**Recording in QA (MT-4):** when a test fails and then passes on rerun during a QA gate, add a row here in the same pass (test, first observed, the failing output, suspected cause, owner, fix target). A rerun never erases the failure. Tests in the never-quarantine list above (security, data integrity, encryption, project recovery, recording safety) always block the gate until the cause is fixed or a human decision is logged; they are never skipped or retried silently. `npm run health:check` (see `scripts/health/`) is a separate ratchet on cycles, boundary violations and function complexity and does not touch test status.

The original docs audit declared no new flaky tests; the D5 observation above is now tracked separately. The1.6.6 engine rebuild race was repaired in198af21 with a deterministic deferred-reply test; earlier native device-contention observations are in CODEX-LOG and require serialized reproduction if they recur. A skip is not automatically a flaky quarantine; inspect its reason at the relevant gate.

## MT-code-health-flaky continuation (Codex, 2026-11-06)

PQ-8 dependency refresh recurrence (Agent: Codex, 2026-11-06): the full native
suite under `planning/hw.ps1 test-native` failed the WASAPI device-list
assertion at `test/native/audioServiceNative.test.ts:77`, `assert.ok(l.ok)`:
`tests 48 / pass 47 / fail 1 / skipped 0` (43121.5947 ms).
Evidence: `planning/pq8-native-tests.log`. This occurred under the hardware
lock; the earlier contention hypothesis is not established and this issue
remains open for native audio/QA maintainers before the 1.6.7 QA gate. No test,
assertion, timeout or production code was changed or quarantined.
The unchanged serialized full rerun passed `tests 48 / pass 48 / fail 0 /
skipped 0` (38674.2597 ms), including the Odyssey output at 44.1/48 kHz.
Evidence: `planning/pq8-native-rerun.log`. The first failure remains unresolved;
this refresh does not clear the release QA gate.

Source review corrects one hypothesis above: both peak-store `put` implementations
already **await** `sweep`; asynchronous stale-entry removal is not established as
the cause. `readableFromEncrypted` awaits reader closure in its generator's
`finally`, but its unopened-stream `close` listener launches closure without
awaiting it. Investigate that lifecycle separately; these observations do not
prove the D3e file-level failure (which had no detailed cause). Do not add retries
or change protected assertions on the basis of these hypotheses alone.

The unchanged full JS suite passed `tests 2303 / pass 2296 / fail 0 / skipped 7`.
After a local native build, the serialized native suite passed
`tests 48 / pass 48 / fail 0 / skipped 0`, including the real Odyssey output at
44.1/48 kHz. Its separate device-loss check logged `no output device on this
machine`, so that physical-device branch remains unverified. Logs are in
`planning/logs/MT-code-health-flaky-codex-*.log`. Neither historic flaky case was
repaired by this pass; both remain open for Lane A investigation.

Further reproduction: while the coverage suite was running, sequential protected
repetition 13 failed after three passing tests, before the peaks test completed:
`test at test\\audioProtected.test.ts:1:1`, `'test failed'`,
`tests 4 / pass 3 / fail 1` (304.7249 ms). The first 12 repetitions passed 4/4.
Log: `planning/logs/MT-code-health-flaky-codex-protected-20.log`.
A subsequent TAP diagnostic series passed all 20 repetitions, 4/4 each
(`MT-code-health-flaky-codex-protected-tap.log`); this does not clear the failure.
The first coverage run also exited 1 despite producing percentages; its detailed
child output was lost by the pre-existing collector. The collector now preserves
the exit status and prints failing child output. The diagnostic coverage rerun
exited 0. Its reported coverage is 94.54% lines, 87.70% branches, 88.54% functions.
The precise process-exit cause remains unproven; capture TAP exitCode/signal on
the next failure before changing production lifecycle code. This protected-data
failure continues to block QA under MT-4; no retries or quarantine were added.

## QA-harness-future-message-session-probe continuation (Claude, 2026-11-06)

D5 music-open session probe (`getSession().filePath` after the known controller project loaded): NOT reproduced in two serial runs of `planning/app/checks/codex-midi-controllers.mjs` (both passed every music-open, future-message, save/reopen and lock step). Root cause stays unestablished; no helper change was made.

Separate finding from the same runs: `protected profile payloads contain no controller metadata marker` failed 2/2 (28/29). The marker sat in plaintext rolling backups (`backups/rolling/*.json`) of the project before protection; `rollingBackupProject` (`src/main/storage.ts`) copies plain bytes on plain saves and `protectProject` does not reseal them. This is a real at-rest exposure, not a harness error. Split to queued `3424z-QA-rolling-backup-plaintext-after-protect` (sonnet, design review first). The check stays unchanged and the 1.6.7 release gate stays closed until it passes. Report: `planning/reports/QA-harness-future-message-session-probe.md`.

**Resolved (QA-rolling-backup-plaintext-after-protect, Claude, 2026-11-06):** `protectProject` (`src/main/projects.ts`) now calls `sealPlainRollingBackups` (`src/main/storage.ts`) before writing the envelope, which rewrites that project's earlier plain rolling copies in place as protected envelopes (kept, not deleted; throws rather than leaving readable history). The second plaintext copy in the profile was the harness's own separate UNPROTECTED "future message" fixture project (its plain rolling backup is by design); the fixture now replaces the private marker in that copy. The profile-wide scan itself is unchanged. `codex-midi-controllers.mjs` 29/29 twice in a row.

## qa:ui visual diffs between identical runs (Claude, UX-ui-qa-gate-c CP4, 2026-11-07)

Pr matrix run twice back to back on the same baselines: run 1 1 diff (`music-light-1366x768@150`, 0.34%); after lengthening the studio settle wait, run 2 had 9 diffs of 0.20-0.44% on `video-*` and `music-*` screens at 1366x768 and 1920x1080 (all medium; no high). Cause not proven; the common factor is the editor/music studio screens, which carry time-based paint (animations, transitions, caret). Fix: the harness injects a `qa-freeze` style (animation/transition none, transparent caret) before every shot and baselines were re-taken with it; no mask or tolerance change. Result after the freeze: baselines re-taken (721 results, 0 fail), immediate rerun 7 medium diffs of 0.29-0.38% (`video-light`/`combined-hc` at 1366x768, `jobs-*` at 1920x1080), none high. So animation/caret is NOT the whole cause; a small time-varying region remains (suspects: header status text, jobs elapsed times). Open: follow-up UX-ui-qa-gate-d CP0 finds the region (diff image of one failing pair) and masks only it; no tolerance change before that. These are visual-test tolerances only, not security/data tests.

### Resolved: header export estimate (UX-ui-qa-gate-d CP0, 2026-11-07)

The diff bounding box (now printed in each visual result, `scripts/qa-ui/png.mjs` `bbox`) of `video-mirage-1366x768@100` was x820-1150, y27-53: the header's export-time estimate, which reads "Est. export: 1–4 s" in one run and "up to 4 s" in another (it depends on what has been measured so far), and shifts the Undo/Redo/Quick buttons beside it. Not a rendering fault. Fix: the harness replaces that one text (and the matching part of the button's aria-label, so axe stays clean) with a fixed "Est. export: 2 s" before each shot; element and position are untouched, no mask, no tolerance change. Baselines re-taken. Verification: the pr matrix run right after the re-take had 0 visual fails (726 results); `jobs-*` 1920x1080 diffs went away with the same fix, so they carried the same estimate. A second consecutive identical pr run was not repeated inside the session time box: re-check in REVIEW-1.6.8.

## claude-midi-record-stall.mjs setup (Claude, QA-1.6.7, 2026-11-07)

First run 10/12: FAIL "select test MIDI input" and FAIL "take started" (stop then said "No MIDI take in progress"; the stall, lock and restart assertions passed). Immediate rerun 12/12. Suspected cause: harness races the MIDI test input becoming selectable after profile encryption; unproven. Owner: Claude. Fix target: wait for the input list before selecting (harness only; product recording-safety assertions unchanged). Not quarantined; a rerun does not erase the failure.

**Fixed (QA-1.6.7k CP6, Claude, 2026-11-07):** the check now refreshes `audio.midi.devices()` and polls `selectInputs(['mm-test-midi-input'])` until it returns `ok` (up to 20 s). No product code or recording-safety assertion changed. Three consecutive runs via `hw.ps1 check`: 12/12, 12/12, 12/12.


## FIX-QA-1.6.9c-health-native recurrence (Agent: codex, 2026-11-11)

The prior QA-1.6.9c locked native run failed `assert.ok(l.ok)` (86 tests,
84 passed, 1 failed, 1 skipped). This task first reran the locked native suite:
86 tests, 85 passed, 0 failed, 1 skipped. The unchanged passing retry did not
resolve the failure. An assertion-message-only diagnostic then captured the
recurrence in a second locked full run: 86 tests, 84 passed, 1 failed, 1 skipped.
Actual output:

```text
AssertionError [ERR_ASSERTION]: WASAPI device enumeration failed: {"ok":false,"error":"timeout"}
at TestContext.<anonymous> (.../test/native/audioServiceNative.test.ts:77:12)
```

Evidence: `planning/reports/FIX-QA-1.6.9c-native-diagnostic.txt`.
The client defaults to a 3000 ms request deadline; native
`describeBackendDevices` synchronously scans and constructs/probes each WASAPI
endpoint through JUCE `createDevice`/`initialise`. The timed-out operation is
now known, but which driver call stalled, and its interaction with watchdog
pings, remain unmeasured. The second run overlapped JS/build load; no quiet-PC
performance claim is made. The hardware lock serializes lanes, not the suite's
own concurrent service processes. Do not infer a contention root cause.

No timeout, assertion, native behavior or quarantine changed. This remains an
open native/QA blocker, carried to `FIX-QA-1.6.9c-native-enumeration-timeout`.
A passing retry or deadline extension alone is insufficient evidence of repair.

### Resolution (FIX-QA-1.6.9c-native-enumeration-timeout, 2026-11-11, Agent: Claude)

Measured under HW-LOCK (WASAPI shared, 7 outputs / 4 inputs on the dev PC):
`listDevices` is a **late reply, not a hang**: 1.6-2.3 s per call, idle. Native
`scanForDevices` is ~10 ms; the time is `createDevice` + capability reads, ~0.5-0.75 s
for two outputs (index 0 and 4), 40-110 ms for each other endpoint. `getState`
33-86 ms, `listBackends` 11 ms. The service was never restarted by the ping watchdog
and answered ping afterwards. Against a 3000 ms deadline that leaves ~1 s of margin,
so any JS/build load on the same PC turned a slow reply into `timeout`.

Repair: `listDevices` has its own bounded deadline (`enumerationTimeoutMs`, 15 s);
all other requests keep 3000 ms; the ping watchdog still kills and restarts a service
that is really hung. Native `listDevices` now also returns `scanMs`, `totalMs` and
per-device `deviceMs` for diagnosis. No device or capability is omitted. Deterministic
regression: `test/audioService.test.ts` (slow-but-alive reply succeeds without a
restart; a hung service still gets an explicit `timeout` at the enumeration deadline).
Limit: a 100%-CPU-load native run did not push enumeration past 1.7 s here, so the
original >3 s overrun was not reproduced natively again; the evidence for the cause is
the measured margin plus the original captured timeout. Fail-then-pass is recorded here:
locked native run 84/1 fail -> repaired locked native run 88 tests, 86 passed, 0 failed, 2 skipped.

## rtEngine "audio kept running during the flood" under full-suite load (DAW-E7d, 2026-11-12)

Real-time timing check (not security/data). `test/rtEngine.test.ts` (native `rt_test.cpp:283`, queue stress: 20000 transport commands, the audio callback must keep running) failed once inside a full `npm test` at concurrency 8 (slowest callback 1954 us; 4142 tests, 4138 pass, 1 fail, 3 skipped) and passed in the full run just before it and alone right after (1/1, 22.9 s). No native code changed in that task. Cause: CPU contention from the parallel suite delays the headless callback thread; the assertion itself is right and stays. Target: run the native RT suites outside the parallel unit run (they have their own `npm run test:rt`), not a wider limit.

## qa:ui nightly state-dependent visual rows (3511ya, 2026-11-11)

Not security/data tests. Rows `music-{mirage,light}`, `home-{mirage,light,hc}`, `dialog-command-search-{mirage,light,hc}` and `settings-{mirage,light,hc}` fail by 0.28-0.44% (1366x768) up to 2-6% (1920x1080, hc) between identical runs of the same build. Evidence (Read of baseline and new shot): the Music page shows `Audio: starting...` with dimmed transport in one shot and `Audio: ready, 48 kHz` with a meter in the other; Home shows the f1 card chip `1 gap in coverage` and the TODAY row for f1 in one shot and not in the other. Cause: the harness captures before the audio-service start and the coverage analysis of the f1 fixture settle (timing, not a layout change). These baselines were NOT refreshed (a refresh would pin one of two valid states). Target: the harness waits for audio state `ready` and for the coverage chip before shooting (future task; do not widen the pixel limit).

## vaultClient chunk-open throughput budget under full-suite load (SEC-key-vault cp3, 2026-11-14)

Performance budget, not security/data. `test/vaultClient.test.ts` "chunk-open throughput" (pipelined vault open must reach 300 MB/s) failed in a full `npm test` at concurrency 8 (283 MB/s) and in three solo runs while the PC was busy (86-127 MB/s with the JS baseline itself down to 175-292 MB/s), and passed alone on a quiet PC (pipelined 506 MB/s, JS 721 MB/s) and in the cp2b full run (577 MB/s). The vault chunk path did not change in cp3. Cause: CPU contention. The budget stays; confirm it on a quiet PC (QUIET) before a release rather than widening it.

## automationWire engine session re-send under full-suite load (SEC-key-vault cp6, 2026-11-14)

`test/automationWire.test.ts` "engine session: throttled, deduplicated, never interleaves two streams, re-sends after a restart" failed once in a full `npm test` at concurrency 8 (`setAutomation` sent twice after the restart, expected once; test line 124) and passed solo and in the next solo run with owners.test.ts. Unrelated to the vault/security change; throttle timing under CPU load. Not security/data. Root cause not yet isolated: if it recurs, make the throttle timer injectable in the test.

## musicAnalysisSealed protected detection under full-suite load (R14-cut-beat-K7-ui, 2026-11-18)

`test/musicAnalysisSealed.test.ts` "protected detection + correction are sealed: no plaintext on disk, never the shared snapshot" failed once in a full `npm test` (109 ms) and passed alone (3/3, 17 ms). The change under test touched no analysis or sealing code. Not quarantined (security test); if it recurs, capture the assertion text from the full run.

## Native CLAP editor + plugin_host instrument-crash under full test:native load (QA-1.6.17, 2026-11-20)

`npm run test:native` (QA-1.6.17 run 2): 2 of 128 failed: CLAP editor (`clap_host_test.cpp:373/399`) and plugin_host instrument-crash (`plugin_host_test.cpp:530`); both files passed 2/2 when re-run alone. In the QA-1.6.17-rerun full run: tests 128, pass 126, fail 0, skipped 2. Load/timing flake of real child processes; not quarantined (plugin isolation / crash recovery tests stay). If it recurs, record the assertion text and the time of the run relative to other builds.

## journeys harness start-of-journey timing (QA-1.6.17-rerun, 2026-11-20)

`npm run journeys`, 3 consecutive runs on the same tree: run 1 stage 4 `song has a recorded MIDI clip of 3 notes` failed (12 s poll in planning/app/checks/j1-stage4-footage.mjs found no take); run 2 reference production `[1] test interface opened, two audio inputs armed` armed only 1 of 2 inputs (`{"d":true,"c":false,"a":false,"b":false}`) and the journey ended on a null click; run 3 all green (45/45, 22/22, 58/58). Each run failed a different first-minute check; passes on re-run. Not data loss. Candidate fix: wait for the armed state (or the take) with a longer, event-based poll in those two checks.

**Diagnosis (FIX-QA-1.6.17-journey-flakes, 2026-11-20): harness races, not product defects.**
- `armed` check: `audio.close()` then `debugNull(2)` then `rec.configure` ran back to back; when the audio service had not finished restarting, `configure` replied `{ok:false,error:"engine stopped"}` and both `rec.track` calls `"engine not ready"`. `rec.track` is only ok after a settled `configure`, so the product never reported ok with one input armed. The harness (combined-e2e-journey.mjs, daw-d18-journey.mjs) now retries the whole open/configure/arm sequence for up to 20 s and prints tries, the last errors and the armed array on failure. Observed after the fix: one run needed `tries:2` with `errs:[{"c":"engine stopped","a":"engine not ready","b":"engine not ready"}]` and ended `armed:[true,true]`; all others `tries:1`.
- MIDI take check: poll window raised 12 s to 20 s; a failure now prints clips, track types, recorder status, the record button state and take/scratch file names. It did not fail again in 3 runs, so its cause is still not observed (the 12 s window was the only suspect).
- New flake seen in run 1 of this task: daw-d18 `openMixAs` clicked `File` then the `Export ▸` entry with fixed 400 ms waits and threw on a null click. It now retries opening the menu up to 5 times and waits for the entry. No check was loosened.
- Result: `npm run journeys` 3 consecutive fully green runs after the fixes (45/45, 22/22, 58/58 each).

## Native plugin_host (run 1) and CLAP editor (run 2) recur under full test:native (QA-1.6.18, 2026-11-20)

`npm run test:native` run 1: `plugin_host_test.cpp:223/225/415/530` failed (restart state, editor-closed event, instrument crash; the file took 59 s against a 60 s test timeout). Run 2 (dot reporter): CLAP editor `clap_host_test.cpp:382/399` ("plugin's own child window is embedded and visible", size held on move) failed. Each file passed alone (pluginHostNative 1/1, clapHostNative all green). Same family as the QA-1.6.17 entry above: real child processes + windows under load; not quarantined. Also one unattributed failure (dot "X") when running `search vectors mediaIndex index-plumbing ai-settings rawKeyBan cloud` in one process; each file passes alone (cloud 22/22; the other five 36/36 + search 6/6), full `npm test` 6239 pass / 0 fail. Candidate fix for the native pair: raise the per-file timeout for pluginHostNative and make the editor-visibility check wait for the child window.

| pluginHostNative (QA-1.6.19) | 2026-11-20 | Run 1 (in test:native): editor relay "event closed/stopped (confirmed by the host)" plugin_host_test.cpp:415. Run 2 (alone): "restarted host got the state in onReady" + "restored gain 0.25 from its first block" plugin_host_test.cpp:223/225. Different checks each run. | claude | host event/restart timing | FIX-QA-1.6.19 cp3 (wait on host events, 5/5 green); not quarantined | fixed 2026-11-20: root causes (1) `HostedSlot::kill()` is an asynchronous TerminateProcess and the test slept a fixed 100 ms before `poll()`, so a still-alive host made poll() return Ready with no restart (onReady never ran); the test now waits on the killed process handle. (2) the service's editor close-and-wait was bounded at 500 ms (raised to 2000 ms; a live host confirms in ms, a dead one returns at once) and the test's `waitEditorEvent` drained and dropped unmatched events and waited only 500 ms for closed/stopped (now keeps unmatched events, 5 s). 5/5 consecutive passes of test/native/pluginHostNative.test.ts after the fix |

| pluginHostNative instrument crash (QA-1.6.19b) | 2026-11-21 | `test:native` full run: `plugin_host_test.cpp:555` "instrument crash detected, host restarted" (slot.crashes==1 && poll==Ready). Same file alone: pass (15.7 s). | claude | same asynchronous-kill race as the QA-1.6.19 entry: the instrument section (lines ~549-555) still does `slot.kill(); Sleep (100);` before `poll (2000, true)`; the FIX-QA-1.6.19 cp3 fix only changed the effect-host and state/editor sections | fixed 2026-11-20 (FIX-QA-1.6.19b): the instrument section now waits on the killed process handle (`waitPidExit`) instead of `Sleep (100)` and prints `slot.crashes` and the state on failure. test/native/pluginHostNative.test.ts: 10/10 consecutive passes alone, and it passes inside 3 further full `test:native` runs. NOTE: the full `npm run test:native` still exits 1 for a different, not yet identified reason (all files pass in chunks); tracked as FIX-QA-1.6.19c (0600z2ca) | pluginHostNative part fixed; full-run exit 1 open |

## CLAP editor show/move checks and a full-run stall (FIX-QA-1.6.19c, 2026-11-20)

The "full `test:native` exits 1" of FIX-QA-1.6.19b was the CLAP editor test (`clap_host_test.cpp` child-visible / size-held checks); the tool truncated the failure summary. Use `--test-reporter=dot` before the file list to see it. Cause: host acks "shown" before the plugin child is attached (30 ms timer) and the shown rect can lag (216 vs 239 high). Fixed test-side (wait for stable rect + visible child; size-held checked against the real window). After the fix: one full run green (148 tests), one full run stalled at 129/148 for 10 min (file not identified; killed). Open: FIX-QA-1.6.19d. Not quarantined.

FIX-QA-1.6.19d (2026-11-20): the stalled run was reproduced once: with `--test-reporter=spec --test-reporter-destination=<file>` the file showed `clap_host_test` FAIL "crash detected, new host process" (`after kill: ready, crashes 0`), i.e. `slot.kill()` is asynchronous and `poll` saw the old host still alive after `Sleep(100)`; the run never finished (pluginSlotService and pluginScanNative never reported; both pass 11/11 and 7/7 alone, so they were collateral of the failed CLAP run, not the cause). Fixed test-side: `clap_host_test.cpp` waits (max 5 s) on the old host's process handle before polling. After the fix, 2 consecutive full runs: 128 tests, 126 pass, 0 fail (54 s and 61 s). Not quarantined.

## CLAP editor "host reports the editor shown" under full parallel test:native (QA-1.6.19c, 2026-11-20)

First full `npm run test:native` (concurrency default) after FIX-QA-1.6.19d: `clap_host_test.cpp:376` "host reports the editor shown" failed (the shown rect was 336x239, flags 0 in the log); the run then produced no further output after the sandbox test and was stopped by the agent after about 10 min. The three CLAP files alone ran with no failure. Same 25 files with `--test-concurrency=1`: tests 128, pass 126, fail 0, cancelled 0, skipped 2. Per the manager decision of 2026-11-21 the native gate passes on the concurrency-1 run. Not quarantined. The ack check at line 376 (5 s `waitAck`, `ackStatus == kAckApplied && state == kEdStateShown`) is still timing-sensitive under parallel load; follow-up to widen or print `ackStatus`/`state` on failure.

## journeys j1-stage4-footage "song has a recorded MIDI clip of 3 notes" under load (QA-1.6.19b, 2026-11-21)

First `npm run journeys` run: stage 4 failed 21/22 on that check (harness timings ~3x slower: songReady 53.9 s vs 18.1 s) right after `npm run build`, `audit:release` and `bench:budgets` on a shared PC. Immediate re-run: 45/45, 22/22, 58/58, stage 4 pass. The check already waits 20 s for the take; under heavy load the MIDI take lands later or the clip has fewer than 3 notes. Not quarantined; if it recurs, widen the wait or retry stop/record once and print the recorder state. Passed on re-run, so not a gate blocker by itself.

**Harness harden (STAB-flaky-native-journeys, 2026-11-22):** `j1-stage4-footage.mjs` retries stop/record once when the 20 s poll misses three notes, then waits up to 30 s; failure detail includes `takeTries` + recorder/armed/scratch. Focused `hw.ps1 check planning/app/checks/j1-stage4-footage.mjs`: 22/22, `takeTries:1`, songReady 20.7 s. Assertion still requires ≥3 notes.

## CLAP editor "host reports the editor shown" hardening (FIX-QA-1.6.19e, 2026-11-21)

`clap_host_test.cpp` now waits 15 s (was 5 s) for the show ack and prints `diag: editor show not confirmed: n= acked= ackSeq= ackStatus= state= elapsedMs=` on failure. Three full `npm run test:native` runs after the change: 128 tests, 126 pass, 0 fail (53.9 s, 55.3 s, 67.3 s); no stall, no diag line, flake not reproduced. Not quarantined; if it recurs, use the diag line to tell a slow host (large elapsedMs, ackSeq < n) from a wrong status/state.

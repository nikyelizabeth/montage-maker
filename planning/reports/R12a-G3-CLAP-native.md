# R12a-G3-CLAP-native — report
Agent: claude-opus
Date: 2026-11-14 (session 6; sessions 1-5 waited on the owner CLAP SDK download)
Result: partial — checkpoint 1 done, checkpoint 2 core done; remainder in planning/queue/3710b1a-R12a-G3-CLAP-native-modes-gui.md

## Journey status
No user-visible journey change: CLAP stays dark in the app (no .clap discovery in the scan IPC, CLAP rows still filtered from slot choices). Existing VST3 journeys unchanged (VST3 host/group/scan native tests pass).

## What / why
- Checkpoint 1 (commit 609cfd0d7): CLAP reading in mm-plugin-scanner.
  - `native/audio-service/cmake/clap-sdk.cmake`: `MM_CLAP_HOSTING` AUTO (default) / ON / OFF. AUTO builds CLAP when a verified SDK is present (clap.h, version.h, DOWNLOADED.txt, 1.x >= 1.2.0) and otherwise prints why it is left out, so a clean checkout (release build) without the gitignored SDK still builds VST3-only. ON fails closed. (Replaces session 5's `MM_ENABLE_CLAP` option, whose cached OFF would have stuck in existing build dirs.)
  - `src/ClapUid.h` (CLAP- + 32 hex SHA-256, BCrypt), `src/ClapScan.h` (clap_entry, ABI check, init(path), factory descriptors, instrument feature, main audio-port channels of a created+initialised instance, stereo fallback, deinit). `PluginScanner.cpp`: `.clap` accepted, CLAP branch under `#if MM_CLAP`, `--formats` answers "VST3" or "VST3 CLAP". Same sandbox / Trusted / hidden-desktop paths.
  - Test-only fixtures (never shipped, only with the SDK): `test/clap_stub.cpp` -> build/Release/clap-stubs/MirageStubClap{GAIN,CRASH,HANG}.clap (gain class: stereo, gain 0.5, 12-byte state, latency 64; synth class: no audio-ports).
  - `src/main/pluginScanner.ts`: scanner answers are checked against the file's format (`parseScannerOutput(out, pluginFormatForPath(path))`); `standardClapFolders()`; `listPluginFiles(..., { clap: true })` opt-in. pluginScanIpc unchanged (dark).
  - CLAP MIT notice (`src/shared/notices.ts`) and DEPENDENCIES row with the 1.2.10 tarball sha256.
- Checkpoint 2 core (commit 88afbca76): CLAP units in mm-plugin-host.
  - `src/ClapInstance.h`: a CLAP class as `juce::AudioPluginInstance`, so the existing unit code (bus negotiation, split-block parameter values, state mailbox, editor protocol, latency/PDC, blame, group modes) runs it unchanged. Main thread: create/init/activate/state/gui/on_main_thread; unit thread: start_processing on first block, process, stop_processing when the worker ends. No allocation/locks on the audio thread (events and input scratch sized in prepareToPlay). Host extensions: thread-check, latency, gui (request_resize), params, state, log, audio-ports, note-ports. Embedded Win32 gui editor (set_parent on the editor window's HWND).
  - `PluginHost.cpp` (CLAP branch only): `.clap` accepted in CLAP builds, load via ClapInstance, CLAP state = plugin bytes (plugin's load decides refusal), mainThreadTick in serveUnit, audioThreadEnd at the end of processLoop.

## Tests (real output, this session)
- `node --import ./test/ts-hooks.mjs --test test/native/clapScanNative.test.ts`: 3 pass / 0 fail (direct, sandboxed, Trusted list both classes with uids CLAP-6644F3D3…/CLAP-E7FEE01C… and layouts [2]/[2], []/[2]; crash -> quarantined "exit code 0xC0000005", hang -> "no answer within 4 s", text file -> "No plugin was found", no stage left).
- `test/native/clapHostNative.test.ts` (runs mm-clap-host-test.exe): ALL PASSED, trusted containment and LPAC: unknown uid load-failed; ready, latency 64; 100 blocks 0.5 x input bit-exact; state 12 bytes, set gain 0.25 ok, bit-exact at 0.25, read-back byte-identical; foreign bytes refused, host alive; kill -> crashes 1, restarts 1, state re-applied 1, restored gain bit-exact. First run failed 1 check per mode because the test sent an offline block to the dead host before restarting (desyncs lockstep); removed that call (the VST3 test does not do it either; format-independent supervisor behaviour).
- `test/clapScan.test.ts test/pluginScan.test.ts test/pluginSlotActions.test.ts test/pluginScanRunner.test.ts test/native/pluginScanNative.test.ts`: 44 pass / 0 fail / 1 skip (real installed plugins, opt-in).
- `test/native/pluginHostNative.test.ts test/native/pluginGroupNative.test.ts test/native/clapScanNative.test.ts`: 5 pass / 0 fail (VST3 host, groups shared/grouped/individual + blame unchanged).
- `test/notices.test.ts` 2/2. `npm run typecheck` clean. `npm run build:native` ok (CLAP SDK 1.2.10 detected). `npm run docs:map` regenerated (new files only).
- NOT run this session: full `npm test`, `npm run build`, full `npm run test:native` (task is partial; the follow-up runs them before its last commit).

## Not done (follow-up 3710b1a)
- CLAP in Shared/Grouped/Individual group hosts + paced real-time run + process-crash blame (cp2).
- Parameter/note event sample-accuracy tests with a param + instrument fixture (code path exists, untested).
- Editor test with a gui fixture (code path exists, untested).
- Service `Main.cpp` path validator/stage name accept .clap (outside this task's Owns).
- G4 approval request for checkpoint 3; checkpoint 3 itself (project format, slots, help + shot) only after approval.

## Decisions (Codex decision = safest option)
- AUTO build mode instead of default-ON: never breaks a checkout without the gitignored SDK; release builds stay VST3-only unless the SDK is present.
- App-side CLAP discovery stays off until the scanner says CLAP and cp3 is approved (a scanner without CLAP would quarantine real CLAP files).
- request_restart ignored for now (no deactivate/activate cycle); documented in ClapInstance.h.
- Input buffers copied to scratch (no in-place assumption).

## Follow-ups / deviations
- Follow-up: planning/queue/3710b1a-R12a-G3-CLAP-native-modes-gui.md. Original text saved: planning/roadmap/tasks/R12a-G3-CLAP-native-original.md.
- Deviation: replaced session 5's `MM_ENABLE_CLAP` with `MM_CLAP_HOSTING` (reason above).

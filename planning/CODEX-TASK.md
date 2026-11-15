## STATE (updated 2026-11-14 session 6 by claude-opus)
Last commit: 88afbca76 1.6.12 plugins: R12a-G3-CLAP-native cp2 part (cp1 = 609cfd0d7). Task closed partial; remainder = queue/3710b1a.
Done: cp1 (MM_CLAP_HOSTING AUTO/ON/OFF in cmake/clap-sdk.cmake, built with SDK 1.2.10; src/ClapUid.h + src/ClapScan.h; PluginScanner .clap path + --formats; fixtures build/Release/clap-stubs/MirageStubClap{GAIN,CRASH,HANG}.clap; main: answer format checked against file, standardClapFolders, listPluginFiles {clap} opt-in (app still VST3-only); CLAP notice + DEPENDENCIES row; test/native/clapScanNative.test.ts 3/3)
Done (cp2 part): src/ClapInstance.h (CLAP class as juce::AudioPluginInstance: activate main thread, start/stop_processing on the unit thread, split-block param values + note/MIDI events, state ext, latency ext -> PDC, embedded gui ext editor, thread-check/latency/gui/params/state/log/ports host exts); PluginHost.cpp CLAP branch; mm-clap-host-test via test/native/clapHostNative.test.ts ALL PASSED (trusted + LPAC: uid select, gain 0.5 bit-exact, latency 64, state byte-exact, foreign state refused, crash -> restart with state).
Next action: follow-up queue/3710b1a (CLAP in group/shared modes + paced real time, param/note event fixture tests, gui fixture + editor test, service Main.cpp .clap path) then cp3 (G4 request first).
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Output: 609cfd0d7, 88afbca76 (partial; follow-up planning/queue/3710b1a-R12a-G3-CLAP-native-modes-gui.md)
Overlap-ok: yes (1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12a-G3-CLAP-native
Release: 1.6.12
Lane: A
Size: large
Depends: R12a-G3-CLAP (shared scan contract, commit in planning/reports/R12a-G3-CLAP.md); OWNER DOWNLOAD of the CLAP SDK (see "Owner action" below)
Owns: native/audio-service/**/clap*, native/audio-service/**/Clap*, native/audio-service/src/PluginScanner.cpp, native/audio-service/src/PluginHost.cpp (CLAP branch only), native/audio-service/CMakeLists.txt (CLAP SDK include + CLAP fixture target only), src/shared/**/plugin*, src/main/pluginScanner.ts (CLAP discovery only), test/**/clap*, docs/help/music/**/plugins*, docs/DEPENDENCIES.md (CLAP row), notices (CLAP MIT text), planning/reports/R12a-G3-CLAP-native.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs; in-process unsafe load bypassing quarantine; project format (pluginState.ts format field) without the G4 approval below
Patent: none known
Tests: npm run typecheck; test/clapScan.test.ts + test/pluginScan.test.ts + test/pluginSlotActions.test.ts; npm run test:native (native touched); full npm test + npm run build before last commit; plugin crash isolation drills (crash/hang CLAP fixtures)

# Owner action (blocking, no purchase)
Agent sessions cannot fetch from the network (`git clone` / `git ls-remote` of https://github.com/free-audio/clap.git refused in R12a-G3-CLAP, 2026-11-14).
Owner/manager: download the latest CLAP 1.x release source (MIT, headers only) from https://github.com/free-audio/clap/releases
into `artifacts/clap-sdk/` (gitignored) so that `artifacts/clap-sdk/include/clap/clap.h` exists, and write
`artifacts/clap-sdk/DOWNLOADED.txt` with tag + archive sha256 (same pattern as artifacts/ffmpeg/src/DOWNLOADED-2026-11-14.txt).
Licence already cleared: planning/legal/G3-PLUGIN-FORMAT-LICENCES.md (CLAP = MIT, ship OK, attribution in notices; never commit SDK files).

# Goal
Finish G-3 CLAP hosting on Windows on top of the shared contract that already accepts CLAP (scan.ts: format 'CLAP', uid `CLAP-` + 32 hex of SHA-256(id), format/path agreement, CLAP rows kept out of slot choices).

## Checkpoints
1. Build wiring + scanner. CMake: `MM_CLAP_SDK_DIR` (default `<repo>/artifacts/clap-sdk/include`), fail closed with a clear message when missing; pin the version in a cmake/clap-sdk.cmake. PluginScanner.cpp: accept `.clap` (file DLL), load `clap_entry`, check `clap_version_is_compatible`, `init(path)`, `clap.plugin-factory`, list descriptors (uid = `CLAP-` + first 32 upper-case hex of SHA-256(id); category instrument if features contain "instrument", else effect; layouts from the audio-ports extension of a created+initialised instance, fallback stereo), `deinit`. Same sandbox/trusted/hidden-desktop paths as VST3. main pluginScanner.ts: discover `*.clap` in `%COMMONPROGRAMFILES%\CLAP` and `%LOCALAPPDATA%\Programs\Common\CLAP` + user folders, call `parseScannerOutput(out, pluginFormatForPath(file))`. Test-only fixture CLAP (gain 0.5, state, latency 64) built only with the SDK, never shipped. Done when: native scanner test lists the fixture with the expected uid/layout; crash + hang fixtures are quarantined (`crash` / `timeout`); clapScan tests pass.
2. Host process: CLAP branch in mm-plugin-host (activate/start_processing on the plugin's audio thread only, process with sample-accurate note/param events, state ext save/load through the existing state protocol, latency ext â†’ PDC, gui ext embedded editor window through the existing editor protocol, all isolation modes as VST3). Done when: fixture CLAP round-trips state byte-exact; reported latency appears in PDC (native test); Individual/Shared/Grouped/Alone each exercised; host crash isolated (slot crash notice, project intact).
3. Project format (G4) + recovery + help. Add `'CLAP'` to PluginRef.format in src/shared/plugins/pluginState.ts and lift the CLAP filter in slotActions.installedFromRows ONLY after manager G4 approval (write planning/approvals request first). Reopen with a missing CLAP is non-destructive (blob kept byte-for-byte, Relink offered). Help page docs/help/music/plugins*.md CLAP section + harness shot; Windows tested, macOS/Linux labelled "not tested". Done when: missing-plugin test passes for a CLAP slot; help + shot committed; notices carry CLAP MIT text.

## Manager decisions (already made in R12a-G3-CLAP)
- CLAP uid = `CLAP-` + 32 upper-case hex of SHA-256(UTF-8 plugin id): fits every existing uid validator (scan, slotPlan, pluginSlotProtocol `[A-Za-z0-9-]{1,64}`), never stores plugin-chosen text in keys; the host re-derives it per descriptor to find the class.
- Scanner answers must match the file's format (`parseScannerOutput(stdout, expect)`), and a cache entry whose descriptions disagree with its path extension rejects the whole cache (rebuild).
- CLAP rows are excluded from slot choices (`installedFromRows`) until checkpoint 3; the project format is not changed before G4 approval.
- SDK stays outside git (licence doc Â§4); no hand-written CLAP ABI.

## Binding rules (every task)
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; CLAP MIT attribution in notices; no GPL.
- User-visible feature ships docs/help + COVERAGE + harness shots. Platforms: Win tested, macOS/Linux honestly "not tested".
- Commit rule: "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted. Unfinished controls stay dark.




## Manager 2026-11-14 20:52
CLAP SDK 1.2.10 (MIT) is in artifacts/clap-sdk/include/clap with DOWNLOADED.txt (URL + sha256) and LICENSE. Continue checkpoint 1. Real-plugin tests stay opt-in (MM_REAL_PLUGIN_TESTS=1, owner-attended). Add the CLAP MIT notice to docs/DEPENDENCIES.md / third-party notices.

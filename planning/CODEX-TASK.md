## STATE (updated 2026-11-15T00:30 by claude-opus)
Last commit: efb798157 cp4 service .clap path (final commit: cp5 G4 request + report)
Done: cp1, cp2, cp3, cp4, cp5 (all)
Next action: none in this task; follow-up queue/3710b1b (VST3 editor focus, CLAP tests in test:native); cp3 of the original task waits for G4 approval (planning/approvals/G4-CLAP-plugin-format-REQUEST.md).
Failing: npm test 10 failures unrelated to this task (mmencOutput whitelist + sealed output from 570c49a6c, FFmpeg/video tests, rtEngine timeout under load passes alone); see report
Files in progress (uncommitted): none

# Task
Status: done
Output: dcfefb27d, efb798157, final report commit
Overlap-ok: yes (1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12a-G3-CLAP-native-modes-gui
Release: 1.6.12
Lane: A
Size: medium
Depends: R12a-G3-CLAP-native (commits 609cfd0d7 cp1, 88afbca76 cp2 part); CLAP SDK in artifacts/clap-sdk (present, 1.2.10)
Owns: native/audio-service/**/clap*, native/audio-service/**/Clap*, native/audio-service/src/PluginHost.cpp (CLAP branch only), native/audio-service/src/Main.cpp (plugin path validator + sandboxed stage name: accept .clap only when the service build has MM_CLAP), native/audio-service/CMakeLists.txt (CLAP fixture/test targets only), test/**/clap*, planning/approvals/G4-CLAP-plugin-format-REQUEST.md, planning/reports/R12a-G3-CLAP-native-modes-gui.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; src/shared/plugins/pluginState.ts format field and slotActions CLAP filter (G4 not approved yet); GPL SDKs; the VST3 path behaviour
Patent: none known
Tests: npm run typecheck; test/native/clapHostNative.test.ts + test/native/clapScanNative.test.ts + test/native/pluginHostNative.test.ts + test/native/pluginGroupNative.test.ts; npm run test:native; full npm test + npm run build before the last commit

## Goal
Finish checkpoint 2 of R12a-G3-CLAP-native (original text: planning/roadmap/tasks/R12a-G3-CLAP-native-original.md) and prepare checkpoint 3.

## Checkpoints
1. Isolation modes + real time. Extend native/audio-service/test/clap_host_test.cpp: the CLAP fixture in Shared / Grouped / Individual group hosts (copy the GroupCtl usage of test/plugin_group_test.cpp) next to the VST3 stub gain, and a paced real-time run (Pacer pattern of plugin_host_test.cpp). Done when: mm-clap-host-test prints ALL PASSED with each mode exercised and a CLAP crash in a group blames only the CLAP unit (add a MirageStubClapPCRASH variant that crashes in process after 0.5 s).
2. Events. Fixture gets one automatable param (id 7 "gain", 0..1) and a note-port instrument class; test: parameter changes at block offsets reach the plugin sample-accurately (block split path), note on/off arrive at their offsets (CLAP dialect), a MIDI-dialect plugin gets CLAP_EVENT_MIDI. Done when: the native test checks exact sample positions.
3. Editor. Fixture gains a gui ext (Win32 child window, fixed size 320x200, can_resize false); test the editor protocol through the host as test/plugin_host_test.cpp testEditor does (shown, moved, hidden, closed, rect reported). Done when: test passes in desktop mode (MM_TEST_WINDOW_MODE=desktop; never foreground).
4. Service path. Main.cpp plugin path validator (line ~1018 `endsWithIgnoreCase(".vst3")`) and the sandboxed stage-name check (~545) accept `.clap` only when built with MM_CLAP (add mm_clap_configure(mm_audio_service)); test through the service (pluginSlotService pattern) that a CLAP slot loads. App side stays dark (no .clap discovery in pluginScanIpc, slots still filter CLAP).
5. G4 request for checkpoint 3: write planning/approvals/G4-CLAP-plugin-format-REQUEST.md (add 'CLAP' to PluginRef.format, lift the installedFromRows CLAP filter, missing-CLAP reopen non-destructive, migration none: additive enum value, old builds see an unknown format -> keep blob byte-for-byte). Do NOT implement checkpoint 3 until approved.

## Manager decisions (already made)
- CLAP uid = CLAP- + 32 upper-case hex of SHA-256(UTF-8 id) (src/ClapUid.h), shared by scanner and host.
- CMake MM_CLAP_HOSTING=AUTO: CLAP is built when a verified SDK is in artifacts/clap-sdk (DOWNLOADED.txt + version 1.x >= 1.2.0); ON fails closed; clean checkouts without the SDK build VST3 only. `mm-plugin-scanner --formats` says which.
- The app keeps CLAP dark: listPluginFiles discovers .clap only with { clap: true }; pluginScanIpc passes VST3 folders only. Turn it on only after the scanner reports CLAP and checkpoint 3 is approved.
- CLAP state is the plugin's own bytes (no JUCE wrapper); the plugin's state->load decides refusal.
- CLAP input and output buffers are kept separate (input copied to a scratch buffer), no in-place assumption.
- request_restart (port/latency change outside activate) is ignored for now; latency is read after activate and when the plugin calls latency.changed.
- Real installed CLAP plugins only with MM_REAL_PLUGIN_TESTS=1 (owner-attended).

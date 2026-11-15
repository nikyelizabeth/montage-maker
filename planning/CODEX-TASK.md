## STATE (updated 2026-11-15 by claude-opus)
Last commit: 6ede2a0a1 R12a-editor-focus-vst3-and-clap-tests cp1-cp3 (+ report/log commit)
Done: cp1 (EditorWindow skips auto-activation for every editor, activate check added), cp2 (CLAP files in test:native), cp3 (combined test:native finishes in ~51 s, per-file times in the report)
Next action: none - task done (report planning/reports/R12a-editor-focus-vst3-and-clap-tests.md)
Failing: none (docs:map:check says docs/MAP.md stale - not in Owns, left to the runner)
Files in progress (uncommitted): none of this task's

# Task
Status: done
Output: 6ede2a0a1
Model: opus
Agents: claude-opus
Id: R12a-editor-focus-vst3-and-clap-tests
Release: 1.6.12
Lane: A
Size: small
Depends: R12a-G3-CLAP-native-modes-gui (commits dcfefb27d, efb798157)
Owns: native/audio-service/src/PluginHost.cpp (EditorWindow class only), native/audio-service/test/plugin_host_test.cpp (testEditor only), package.json ("test:native" script line only), planning/reports/R12a-editor-focus-vst3-and-clap-tests.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; src/shared/plugins/pluginState.ts (G4 CLAP not approved); the editor protocol (PluginHandoff.h); ClapInstance.h
Patent: none known
Tests: npm run typecheck; test/native/pluginHostNative.test.ts + test/native/pluginSlotService.test.ts + test/native/clapHostNative.test.ts; npm run test:native; full npm test + npm run build before the last commit

## Goal
Make "an editor shown by the service never takes the focus" hold for VST3 editors by design, not by luck, and run the CLAP native tests with the native suite.

## Background (found in R12a-G3-CLAP-native-modes-gui)
JUCE's `TopLevelWindow::visibilityChanged()` calls `toFront (true)` on every show of a non-temporary window, i.e.
`SetForegroundWindow`. The host's `EditorWindow` (PluginHost.cpp) shows with SW_SHOWNA, so the documented contract ("shown
without taking the focus; only an explicit user Show activates") only holds while the Windows foreground lock refuses the
request. In mm-clap-host-test the CLAP editor took the foreground 4/4 runs; with the override below it did not (proof in
planning/reports/R12a-G3-CLAP-native-modes-gui.md). The CLAP task applied the override to CLAP editors only (`quiet`
flag), because the VST3 path was out of its bounds. VST3 editors still call toFront(true) on show.

## Checkpoints
1. EditorWindow: drop the `quiet` flag and skip the automatic activation for every editor (`visibilityChanged()` does not
   call TopLevelWindow's toFront); keep `d.activate -> toFront (true)` for an explicit user Show. Done when: the
   plugin_host_test testEditor check "shown without taking the focus" passes AND a new check proves a `kEdShow` with
   `activate = 1` does bring the window to the foreground (or is refused only by the OS foreground lock, reported, not
   failed); pluginHostNative + pluginSlotService (editor relay) + clapHostNative green.
2. package.json "test:native": add test/native/clapScanNative.test.ts, test/native/clapHostNative.test.ts,
   test/native/clapSlotService.test.ts (they skip themselves without the CLAP SDK). Done when: `npm run test:native` runs
   them (pass or skip with the reason) and is green.

3. Find which test:native file stalled the combined run in R12a-G3-CLAP-native-modes-gui (it was stopped after 20 min,
   102 ok / 0 not ok; every file passed when run alone). Done when: `npm run test:native` finishes, with the run time
   of each file recorded in the report.

## Manager decisions (already made)
- The focus fix is a bug fix toward the documented editor contract (design section 15), not a behaviour change request.
- ResizableWindow::visibilityChanged's other step (updateLastPosIfShowing) is not used by the editor host (bounds are
  reported from GetWindowRect every pump); skipping it is accepted.
- No change to the editor protocol or the service relay.

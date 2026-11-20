# R12a-editor-focus-vst3-and-clap-tests

Agent: claude-opus
Result: done
Commits: 6ede2a0a1 (code + tests + test:native), plus the report/log commit that follows it.

Re-promotion note (2026-11-20, claude-opus): the task was promoted again after completion. 6ede2a0a1 and d32da174c are on
HEAD (`git merge-base --is-ancestor 6ede2a0a1 HEAD` exit 0); package.json test:native already lists the CLAP tests.
Re-run `node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts test/native/pluginSlotService.test.ts
test/native/clapHostNative.test.ts`: tests 13, pass 13, fail 0 (incl. "activate: editor took the foreground"). No code change.

Journey status: no journey stage changes. Plugin editors (Music Studio > Effects on a track > plugin editor) keep working;
the change only stops a VST3 editor from grabbing the focus when the service shows or re-shows it.

## What and why
- **cp1 - focus (native/audio-service/src/PluginHost.cpp, `EditorWindow` only).** JUCE's
  `TopLevelWindow::visibilityChanged()` calls `toFront (true)` (SetForegroundWindow) on every show. The CLAP task turned that
  off for CLAP editors only (`quiet` flag). Now `EditorWindow::visibilityChanged()` is empty for every editor, the `quiet`
  flag and the CLAP `dynamic_cast` in `EditorHost::create` are gone, and `EditorHost::apply` still calls
  `window->toFront (true)` when `d.activate` is set (explicit user Show). ResizableWindow's other step in
  visibilityChanged (last-position bookkeeping) is not used: bounds come from GetWindowRect every pump (manager decision).
  No change to PluginHandoff.h, the relay or ClapInstance.h.
- **cp1 - test (native/audio-service/test/plugin_host_test.cpp, `testEditor` only).** Kept "shown without taking the focus"
  (first show). New: after park + "shown again", "re-shown (no activate) without taking the focus"; then a `kEdShow` with
  `activate = 1` (after `AllowSetForegroundWindow (host pid)`): acknowledged + visible are checked; taking the foreground is
  printed, and an OS foreground-lock refusal is printed as "reported, not failed" (task rule).
- **cp2 - package.json `test:native`:** appended test/native/clapScanNative.test.ts, clapHostNative.test.ts,
  clapSlotService.test.ts (they skip themselves without the CLAP SDK; this machine has it, so they ran).
- **cp3 - combined run:** `npm run test:native` finished every time (no stall); per-file times below.

## Tests (real output)
- `npm run build:native`: built clean (PluginHost.cpp, plugin_host_test.cpp recompiled; mm-plugin-host.exe,
  mm-plugin-host-test.exe, mm-clap-host-test.exe linked).
- Focused: `node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts test/native/pluginSlotService.test.ts test/native/clapHostNative.test.ts`
  -> `ℹ tests 13 / ℹ pass 13 / ℹ fail 0`. testEditor printed `activate: editor took the foreground`; both mm-plugin-host-test
  and mm-clap-host-test printed `ALL PASSED`.
- `npm run test:native` (with the 3 CLAP files), 4 combined runs:
  1. exit 1; the failing test's lines were lost in the tool's output truncation (the visible parts showed only passes).
     Not identified; the same "first run exit 1, output truncated, rerun green" pattern is in earlier log lines.
  2. dot + TAP file: `# tests 127 / # pass 125 / # fail 0 / # skipped 2 / # duration_ms 50702`.
  3. dot + spec + junit files: 127 dots, exit 0 (junit used for the per-file table).
  4. exact `npm run test:native`: `ℹ tests 127 / ℹ pass 125 / ℹ fail 0 / ℹ skipped 2 / ℹ duration_ms 50682`.
  Skips: real ASIO driver open (needs MM_ASIO_OPEN=1, QUIET) and real installed plugins (MM_REAL_PLUGIN_TESTS=1).
  In run 2-4 the testEditor activate line was `foreground refused by the OS foreground lock ... reported, not failed`
  (files run in parallel, so the foreground belonged to another window): the refusal path works as designed.
- `npm run typecheck`: clean (no output).
- Full `npm test`: `ℹ tests 5299 / ℹ pass 5291 / ℹ fail 0 / ℹ skipped 8 / ℹ duration_ms 212278`.
- `npm run build`: ok (main, preload, renderer built).
- `npm run docs:map:check`: "docs/MAP.md is stale". docs/MAP.md is not in this task's Owns and the change is inside one
  class's body; left for the runner's MAP regeneration.

## cp3: per-file time in the combined run (junit, sum of test times; files run in parallel, wall 50.7 s)
| file | s | file | s |
|---|---|---|---|
| audioServiceV2 | 49.2 (24.2 = "exits by itself when nobody connects") | pluginEngineNative | 22.3 |
| audioServiceNative | 26.4 (12.6 WASAPI enumeration timing) | pluginHostNative | 23.5 |
| pluginScanNative | 24.6 (12.8 private-desktop message box) | pluginSlotService | 13.6 |
| audioRenderNative | 13.2 | clapHostNative | 12.9 |
| pluginGroupNative | 9.4 | clapScanNative | 6.4 |
| audioClipNative | 6.2 | audioAsioNative | 6.0 |
| pluginInstrumentNative | 5.2 | audioEngineNative | 4.5 |
| audioBusyProtectedNative | 4.4 | perfService | 4.4 |
| automationNative | 3.3 | pluginSandboxNative | 3.3 |
| clapSlotService | 3.1 | audioPlaybackNative | 2.4 |
| audioLoudnessNative | 1.6 | audioStemsNative | 1.5 |
| pluginHostingService | 1.3 | audioBufferSizesNative | 1.0 |
| audioDeviceSessionNative | 0.3 | | |

Which file stalled the R12a-G3 run: **not reproduced** in 4 combined runs (none took over 51 s). That run reported up to
pluginSandboxNative (file 14), so the held-back file was pluginHostNative or later. Codex decision (most likely cause, not
proven): pluginHostNative's editor test was the one window that could still call SetForegroundWindow on show (VST3 path);
with that removed, nothing in the suite activates a window except the explicit activate=1 check. Every file now finishes
within the 60 s per-test timeout, so a real hang would fail that test instead of stalling the run.

## In-app checks
None: no UI change; the native test drives the real editor window.

## Deviations / notes
- The `ClapInstance.h` include and other CLAP uses in PluginHost.cpp are unchanged (only the editor focus cast was removed).
- Untracked `native/audio-service/src/PluginHost.cpp.tail.txt` was already in the tree, not from this task. Manager: delete.
- Pre-existing dirty planning/ files (shots, checks, reports) were left uncommitted.

## Follow-ups
None required.

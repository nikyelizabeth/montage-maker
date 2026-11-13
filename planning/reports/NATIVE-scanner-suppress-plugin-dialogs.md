# NATIVE-scanner-suppress-plugin-dialogs
Agent: claude (Claude Sonnet 5.5)
Result: done (real-plugin Melda investigation deferred, see below)

## What / why
A plugin's own message box during a SCAN (e.g. MeldaProduction "plugin kernel not found") must never appear on the user's desktop.
The scanner launcher (`mm-plugin-scanner --sandbox|--trusted`) now creates a private, never-switched-to desktop in WinSta0 and starts the scan child on it (`STARTUPINFO.lpDesktop`).
- Desktop DACL: current user GENERIC_ALL; for sandboxed scans also the per-scan container SID (read/write objects, create window/menu, enumerate). Nothing else.
- Fails closed: if the desktop cannot be created or the child cannot be launched on it, the launcher exits 70 (existing "sandbox could not start" path), never a visible scan.
- A plugin that blocks on its dialog is ended by the existing scan timeout -> quarantined ("Reading this plugin took too long.") like any hang; the job kills the child.
- Desktop handle closed after the child exits (and on every launcher failure path). Plugin editor windows are untouched (the audio host never uses this field).

## Files
- `native/audio-service/src/PluginScanner.cpp`: `createHiddenDesktop`, `runLauncher` wiring.
- `native/audio-service/src/Sandbox.h` (outside Owns, minimal additive change): optional `LaunchRequest::desktopName`, empty = unchanged behaviour for the plugin host.
- `native/audio-service/CMakeLists.txt` (outside Owns): two new test-only stubs, DESKTOP and DIALOG, in the existing stub loop.
- `native/audio-service/test/scan_stub.cpp`: `MM_STUB_DESKTOP` (exit 0xDE5C if not on "Default", 0xDEF0 if on it), `MM_STUB_DIALOG` (blocking MessageBoxW).
- `test/native/pluginScanNative.test.ts`: new test.
- `src/main/pluginScanner.ts`: no change needed (timeout/quarantine already correct).

## Evidence (real output)
- `npm run build:native`: built, incl. StubDESKTOP.vst3 / StubDIALOG.vst3.
- `node --import ./test/ts-hooks.mjs --test test/native/pluginScanNative.test.ts test/pluginScanner.test.ts`: tests 8, pass 7, fail 0, skipped 1 (real plugins, MM_REAL_PLUGIN_TESTS).
  - `desktop {"boxed":{"kind":"crash","detail":"exit code 56924"},"trusted":{"kind":"crash","detail":"exit code 56924"}}` (56924 = 0xDE5C = private desktop, both sandboxed and Trusted).
  - DIALOG stub: `timeout` in both modes (message box raised on the hidden desktop, unanswerable, scan cut off).
  - existing crash/hang/secret/junction/container/trusted tests unchanged and passing.
- `npm run typecheck`: clean. `npm run docs:map`: regenerated.
- Not run: full `npm test`/`test:native` (task is medium; change to Sandbox.h is additive). Note: a first test draft used `tasklist /v` to look for the dialog title and hung for 400 s; replaced by the desktop-name stub, which is the stronger proof.

## Melda sandbox failure (investigation)
Not run against real plugins (rule: real plugin runs only with MM_REAL_PLUGIN_TESTS=1, manager-scheduled). Untested hypotheses for the owner-attended E2c2 run: Melda's "kernel not found" most likely comes from it reading its own data under `%ProgramData%\MeldaProduction` / `%CommonProgramFiles%\MeldaProduction` (and per-user `%APPDATA%\MeldaProduction`), which the LPAC cannot read because the stage copies only the plugin bundle. A safe fix would be a per-vendor read-only grant of those exact folders to the scan container, but that widens the sandbox (security policy change): not done; needs the real-plugin run to confirm the path first. Now that dialogs are hidden, the symptom for such a plugin becomes a clean timeout/quarantine instead of a visible box.

## Deferred / follow-ups
- Melda data-folder grant: fold into the existing queue-hold DAW-E2c2 real-plugin scan (needs owner-attended run + security review). No new queue file.
- Optional UX: a specific "needs its own installer files" reason for desktop-timeouts is not added (cannot distinguish dialog from hang).

Manager: delete `native/audio-service/src/PluginHost.cpp.tail.txt` (stray untracked file present before this task; not mine, left untouched).

# DAW-E3c2: sandboxed scanner gets registryRead, policy.ts states it

Agent: claude-opus
Result: done
Release: 1.6.11 (queue file 3530bb)

## Journey status
Plugin scan journey: sandboxed scans of plugins with an embedded manifest (practically all) no longer end `sandbox-refused` for that cause; measured with the test stubs (crash / hang / secret reader now run inside the LPAC). Real installed plugins not rescanned (needs `MM_REAL_PLUGIN_TESTS=1`, manager + owner). No regression: hostile probe ALL PASSED, junction test still refused, Trusted scan unchanged.

## What / why
DAW-E3c measured that LPAC plugin loads fail because the loader reads HKLM SideBySide for a DLL's embedded manifest; the plugin host got the `registryRead` named capability. The scanner child (DAW-E2b `--sandbox`) did not, so every sandboxed scan of a real plugin ended `sandbox-refused`.

Touched modules: native audio-service (`PluginScanner.cpp`, test-only `test/scan_stub.cpp`, README), shared sandbox policy (`src/shared/sandbox/policy.ts`), plugin threat model.

1. `PluginScanner.cpp runLauncher`: `if (!trusted) r.lpacCapabilities = { L"registryRead" };` — sandboxed mode only, never `--trusted`. The native allow-list in `Sandbox.h` (registryRead only, LPAC only, ≤2, distinct) is unchanged and remains the enforcement.
2. `policy.ts`: `LaunchPolicy.lpacCapabilities: Array<'registryRead'>`; `launchPolicy()` emits `['registryRead']` only for sandboxed, offline (LPAC) `vst3` subjects; `[]` for Trusted, for the network-allowed plain-AppContainer mode and for `ofx`/`extension`/`browser-source` (unmeasured there). A protected project (always offline LPAC) keeps it.
3. Rescan: existing `pluginScanRunner.test.ts` "scanner change" test confirms `sandbox-refused` entries are rescanned once when the scanner hash changes (the rebuilt `mm-plugin-scanner.exe` is a new binary, so the next pass rescans them once).
4. Threat model: T12 row, 5.2 Launcher + "Load refused inside LPAC" + new "Measured with registryRead" bullet, 5.3 Implementation/Review/last bullet, section 7 registry-disclosure entry, section 8 (`lessPrivileged`, `lpacCapabilities`), matrix rows (scan stubs measured; TONEX marked "rescan with it not yet measured").

## Codex decision (deviation): test-only stub edited outside Owns
`native/audio-service/test/scan_stub.cpp` was not in `Owns:`. With the capability the SECRET stub runs, but inside an AppContainer `%TEMP%` is redirected to the container's own `AC\Temp`, so it answered 0x404 (file not found) — it never tried the user-profile file, which would make the checkpoint-1 assertion meaningless. Safest option: the test-only stub (never shipped) now falls back to `%USERPROFILE%\AppData\Local\Temp\mm-scan-secret.txt` when the TEMP path is not found. Unsandboxed/Trusted behaviour is unchanged (TEMP finds the file first; 0x5EC2E7 in both runs). Sandboxed result: 0x5AFE = access denied.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/native/pluginScanNative.test.ts`: first run after the scanner change: 5 pass 1 fail (secret stub `exit code 1028` = 0x404, cause above); after the stub fix: `tests 7, pass 6, fail 0, skipped 1` (real-plugin matrix skipped). No KNOWN-LIMIT line. Output: crash stub `['quarantined','The scanner crashed while reading this plugin.','exit code 0xC0000005']`, bundle `{"kind":"crash","detail":"exit code 0xC0000005"}`, hang `'Reading this plugin took too long.','no answer within 4 s'`, sandboxed secret `{"kind":"crash","detail":"exit code 23294"}` (0x5AFE) vs control `exit code 6210279`, junction `{"kind":"sandbox-refused",...}`.
- `test/pluginSandboxPolicy.test.ts`: 18/18 pass incl. new "LPAC named capability registryRead: sandboxed offline vst3 only (DAW-E3c2, threat model 5.3)".
- `test/pluginScanRunner.test.ts --test-name-pattern=scanner`: 5/5 pass incl. "scanner change: sandbox-refused entries are rescanned once when the scanner hash differs, never when unchanged".
- `npm run typecheck`: ok. `npm run build:native`: ok. `npm run test:native`: `tests 94, pass 92, fail 0, skipped 2` (mm-sandbox-test hostile probe ALL PASSED; mm-plugin-host-test ALL PASSED). `npm test`: `tests 3967, pass 3964, fail 0, skipped 3`. `npm run build`: ok. `npm run docs:map`: regenerated (1752 files).

## Review
No review agent: this step applies the capability decision already reviewed and approved in DAW-E3c (senior-engineer Sonnet 2026-11-12, "approve with changes"); no new architecture or new security policy (CURRENT-RULES section 3).

## Not done / follow-ups
- Real plugins (TONEX, MUtility) rescanned with `registryRead`: needs an `MM_REAL_PLUGIN_TESTS=1` run scheduled by the manager with the owner's OK (existing queue-hold item DAW-E2c real-plugin scan). No new queue file.
- Unrelated untracked file left alone: `test/j2kProbe.scratch.test.ts` (not from this task).

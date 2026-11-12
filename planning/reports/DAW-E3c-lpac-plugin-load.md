# DAW-E3c — VST3 plugin loads inside the LPAC plugin host

Agent: claude-opus
Result: done
Date: 2026-11-12

## Journey status
Music Studio "effect insert on a track" with a Sandboxed plugin: the host now loads the plugin inside the Less-Privileged AppContainer (previously every sandboxed load failed with Win32 5, so only Trusted worked). Measured with the test stub; real plugins untested (MM_REAL_PLUGIN_TESTS not scheduled). No journey stage regressed (npm test, test:native green).

## What / why
- **cp1 Denied object (measured, Windows 11 build 26300).** A staged copy of `mm-plugin-host-test.exe` runs one operation per container launch and exits with the Win32 error (`--lpac-probe`). Results (LPAC+mitigations / LPAC / LPAC+registryRead / plain AppContainer):
  - stage dir attr/listing, read of staged exe and DLL, GENERIC_READ|EXECUTE, SEC_IMAGE section, AS_DATAFILE, AS_IMAGE_RESOURCE: 0 / 0 / 0 / 0
  - each of the stub's 38 imports loaded alone (all System32 files carry ALL RESTRICTED APPLICATION PACKAGES RX): 0
  - CreateActCtx from the DLL's manifest resource 2 (trustInfo + Common-Controls 6.0): **5 / 5** / 0 / 0
  - CreateActCtx from a dependency-free manifest file / a Common-Controls-only manifest: **5 / 5** (LPAC) / 0 / 0
  - WinSxS, WinSxS\Manifests, Common-Controls 6.0 manifest read: 0 everywhere
  - RegOpenKeyEx HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\SideBySide (and \Winners): **5** / – / 0 / 0
  - full LoadLibraryEx of the staged plugin: **5 / 5** / **0** / 0
  - Staged DLL ACE: `package:001200A9(inh)`; job UI limits make no difference.
  **Denied object: the HKLM SideBySide registry keys**, read by the in-process SxS activation-context generator for any DLL with an embedded manifest (MSVC default). Same cause as the scanner's `sandbox-refused`.
- **cp2 Design** (docs/security/plugin-threat-model.md 5.3 + T12 row + sections 6, 7, 9): sandboxed hosts get the Windows LPAC capability `registryRead`. `LaunchRequest.lpacCapabilities` (default empty: every existing launch unchanged), allow-list = `registryRead` only, LPAC launches only, ≤2, distinct, fails closed. Accepted disclosure measured key by key = plain-AppContainer registry read parity incl. HKCU Environment/RecentDocs/TypedPaths; HKCU Run, HKLM\SECURITY, HKLM/HKCU writes, user-profile files, sockets stay refused. Rejected: plain AppContainer (file read via ALL APPLICATION PACKAGES), stripping the manifest from the staged copy, ACLs on system keys.
  **senior-engineer (Sonnet) verdict: approve with changes, no blockers.** Taken: distinct names; refusal + non-widening tests; Environment/API-token + project-state exfil wording; "none found (by elimination)" wording; protected-projects line; section 7 entries; matrix rows only from measurements; supervisor never retries without the capability or unsandboxed. Deferred: `policy.ts launchPolicy()` emitting the capability (outside Owns) -> follow-up 3530bb.
- **cp3 Implementation**: Sandbox.h (`allowedLpacCapability`, `capabilitySid` via DeriveCapabilitySidsFromName resolved from kernelbase, launch checks + capability array), PluginHostSupervisor.h (`registryRead` on every sandboxed host launch), plugin_host_test.cpp (probe child, `MM_LPAC_DIAG=1` diagnosis table, "LPAC + registryRead" checks, sandboxed run now requires Ready and runs the full real-time + crash test; KNOWN-LIMIT removed), pluginHostNative.test.ts (asserts the sandboxed parts ran and no KNOWN-LIMIT).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts test/native/pluginSandboxNative.test.ts` -> tests 2, pass 2, fail 0. Host test excerpt:
  ```
  staged plugin LoadLibrary: LPAC 5, LPAC + registryRead 0
  read -> 5 user-profile file read refused (T1) | regcu -> 5 HKCU Run | regwrite -> 5 | regcuwrite -> 5 | socket -> 10013
  sandboxed (LPAC) launch: staged host + plugin
    ui limits off: ready  (154 ms)
    ui limits on: ready  (70 ms)
  real host, sandboxed (LPAC): stub gain effect real-time, host killed mid-run, restart
    running: blocks 173 wet 171 dry 0 fade 1 late 0
    dead host: wet 0 dry 52 fade 0
    after kill: poll -> ready, crashes 1, restarts 1, generation 9
    re-enabled: wet 86 dry 0 fade 0
  ALL PASSED
  ```
  Hostile probe (mm-sandbox-test): ALL PASSED (T1-T7, launcher refusals, hash checks, stale containers).
- `npm run test:native` -> tests 94, pass 92, fail 0, skipped 2 (real ASIO open, real installed plugins: env-gated).
- `npm test` -> tests 3966, pass 3963, fail 0, skipped 3.
- `npm run typecheck` ok; `npm run build` ok; `npm run build:native` ok; `npm run docs:map` regenerated.

## Compatibility matrix (section 9)
Mirage Stub Gain: Sandboxed hosting loads with registryRead (real-time + crash test pass); without it Win32 5. Third-party plugins: untested.

## Deviations
- Sandbox.h: `launch()` itself gained the named-capability path (Owns said "host launch helpers only"); default semantics unchanged, proven by mm-sandbox-test ALL PASSED.
- native/audio-service/README.md not updated (outside Owns) -> follow-up 3530bb.
- CMakeLists.txt unchanged (test exe already links ws2_32/advapi32).

## Follow-ups
- planning/queue/3530bb-DAW-E3c2-scanner-registryRead-policy.md: scanner `--sandbox` gets registryRead (scan stubs/TONEX `sandbox-refused` have the same cause; SECRET stub must then be proven blocked sandboxed), `policy.ts` emits the capability, README, rescan via scannerSha256.
- Real third-party plugin hosting in the LPAC: needs a scheduled MM_REAL_PLUGIN_TESTS run (owner OK).

## Commits
See CODEX-LOG line / STATE (single commit for cp1-4).

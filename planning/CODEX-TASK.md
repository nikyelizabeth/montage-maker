## STATE (updated 2026-11-12 by claude-opus)
Last commit: ca16c899 1.6.11 plugins: DAW-E3c2 sandboxed scanner child gets LPAC registryRead ... (claude-opus)
Done: 1, 2, 3, 4
Next action: none (task done; real-plugin rescan with registryRead needs an MM_REAL_PLUGIN_TESTS=1 run scheduled by the manager)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: ca16c899
Model: opus
Agents: claude-opus
Id: DAW-E3c2-scanner-registryRead-policy
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E3c-lpac-plugin-load (registryRead in Sandbox.h + PluginHostSupervisor.h, threat model 5.3)
Owns: native/audio-service/src/PluginScanner.cpp, native/audio-service/README.md, src/shared/sandbox/policy.ts, test/pluginSandboxPolicy.test.ts, test/native/pluginScanNative.test.ts, docs/security/plugin-threat-model.md
Must-not-touch: Sandbox.h launch semantics (named-capability allow-list stays registryRead only), mm-sandbox-test hostile probe (must keep passing, never quarantined), Trusted-scan rules (5.2.1), stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginSandboxPolicy.test.ts test/native/pluginScanNative.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native + npm run build before the last commit

## Goal
DAW-E3c found why plugin modules do not load in the LPAC: any DLL with an embedded manifest makes the loader build an activation context, which reads HKLM SideBySide; an LPAC has no HKLM read without the `registryRead` capability (threat model 5.3, measured table). The plugin HOST now launches with `registryRead`; the SCANNER (DAW-E2b, `--sandbox`) still does not, so every sandboxed scan of a real plugin ends `sandbox-refused` (stubs, TONEX). Give the scanner child the same capability and make policy.ts the single place that states it.

## Checkpoints
1. Scanner: `runLauncher` (sandboxed mode only) sets `r.lpacCapabilities = { L"registryRead" }`; README line for the scanner + host updated. Done when: test/native/pluginScanNative.test.ts no longer prints KNOWN-LIMIT; the crash stub is quarantined `crash`, the hang stub `timeout`, and the SECRET stub runs sandboxed and does NOT read the user-profile secret (assert its exit/answer shows the read was refused); junction test still access denied.
2. policy.ts: `launchPolicy()` emits `lpacCapabilities: ['registryRead']` for sandboxed vst3 subjects (never for Trusted, never for the network-allowed plain AppContainer mode), with a test; threat model section 8 + 5.3 "Implementation" line updated (native allow-list remains the enforcement). Done when: pluginSandboxPolicy tests pass with the new cases.
3. Rescan: confirm the stored `scannerSha256` rescan (5.2.1) picks up `sandbox-refused` entries once after the scanner binary changes (existing test or a new small one). Done when: test output quoted.
4. Threat model 5.2 "Load refused inside LPAC" + section 7 + matrix rows for the scan stubs updated from measurements only; report, CODEX-LOG line, STATE, Status done.

## Manager decisions (made by the builder in DAW-E3c, keep them)
- `registryRead` is accepted for sandboxed plugin code (senior-engineer Sonnet 2026-11-12: approve with changes): registry READ parity with a plain AppContainer incl. HKCU Environment/RecentDocs; writes, HKCU Run, HKLM\SECURITY, user-profile files and sockets stay refused (measured). Do not add any other capability.
- Never retry a refused launch without the capability or with the user token; never fall back to Trusted automatically.
- Real installed plugins only with MM_REAL_PLUGIN_TESTS=1 when the manager schedules it with the owner's OK; stubs otherwise.
- Commit rule: "1.6.11 plugins: DAW-E3c2 ... (claude-opus)" with Co-Authored-By line.

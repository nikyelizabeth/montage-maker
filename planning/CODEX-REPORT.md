# DAW-E3c2: sandboxed scanner gets registryRead, policy.ts states it

Agent: claude-opus
Result: done

Journey: sandboxed plugin scan — stubs with an MSVC manifest now load and run inside the LPAC scanner (crash/hang quarantined with their real reason, secret read refused). Real plugins not rescanned (needs MM_REAL_PLUGIN_TESTS=1). No regressions.

Full report: planning/reports/DAW-E3c2-scanner-registryRead-policy.md

- Scanner: `runLauncher` sets `lpacCapabilities = { registryRead }` in `--sandbox` mode only (never Trusted); native allow-list unchanged.
- policy.ts: `launchPolicy().lpacCapabilities = ['registryRead']` for sandboxed offline vst3 only; tested.
- Deviation: test-only `scan_stub.cpp` (outside Owns) falls back to %USERPROFILE%\AppData\Local\Temp because AppContainer redirects %TEMP%; sandboxed read = access denied 0x5AFE.
- Tests: pluginScanNative 6/7 (1 skipped real-plugin), pluginSandboxPolicy 18/18, scanner-change rescan test pass; test:native 92/94 0 fail 2 skipped; npm test 3964/3967 0 fail 3 skipped; typecheck, build, build:native ok; MAP regenerated.

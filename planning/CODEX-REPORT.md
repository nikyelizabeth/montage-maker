# DAW-E3c: VST3 plugin loads inside the LPAC plugin host

Agent: claude-opus
Result: done

Journey: Sandboxed effect insert on a track now loads inside the LPAC (test stub measured; real plugins untested). No regressions.

Full report: planning/reports/DAW-E3c-lpac-plugin-load.md

- Cause (measured): the loader builds an activation context for any DLL with an embedded manifest; the SxS generator reads HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\SideBySide, which an LPAC cannot open (5). File/section/import access was fine.
- Fix: LPAC capability `registryRead` on every sandboxed plugin host (Sandbox.h `lpacCapabilities`, allow-list registryRead only; PluginHostSupervisor.h). Accepted disclosure = plain-AppContainer registry read (threat model 5.3, T12). senior-engineer (Sonnet): approve with changes, taken.
- Tests: pluginHostNative + pluginSandboxNative 2/2 pass (sandboxed real-time + crash test passes, hostile probe ALL PASSED); test:native 92/94 0 fail 2 skipped; npm test 3963/3966 0 fail 3 skipped; typecheck, build, build:native ok; MAP regenerated.
- Follow-up: planning/queue/3530bb-DAW-E3c2-scanner-registryRead-policy.md (scanner + policy.ts + README).

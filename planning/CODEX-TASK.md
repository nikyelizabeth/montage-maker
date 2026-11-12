## STATE (updated 2026-11-12 by claude-opus)
Last commit: (DAW-E3c commit, sha in CODEX-LOG / Output) 1.6.11 plugins: DAW-E3c plugin loads inside the LPAC host (registryRead)
Done: cp1 (denied object = HKLM SideBySide keys via SxS activation context), cp2 (threat model 5.3 + senior-engineer approve-with-changes), cp3 (registryRead on sandboxed hosts; sandboxed real-time + crash test passes, KNOWN-LIMIT gone, hostile probe passes), cp4 (report, matrix, log)
Next action: none in this task; follow-up planning/queue/3530bb-DAW-E3c2-scanner-registryRead-policy.md
Failing: none (npm test 3963/3966 0 fail; test:native 92/94 0 fail)
Files in progress (uncommitted): none of this task's (runner/manager planning files left dirty, not committed)

# Task

Status: done
Output: see STATE / CODEX-LOG
Model: opus
Agents: claude-opus
Id: DAW-E3c-lpac-plugin-load
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E3 cp3 (6acc5805); coordinate with DAW-E2b-sandboxed-scanner (3520b): same staging design, do not duplicate it
Owns: native/audio-service/src/PluginHost.cpp, native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/Sandbox.h (host launch helpers only), native/audio-service/test/plugin_host_test.cpp, native/audio-service/test/host_stub_gain.cpp, native/audio-service/CMakeLists.txt, test/native/pluginHostNative.test.ts, docs/security/plugin-threat-model.md
Must-not-touch: Sandbox.h launch/broker semantics proven by mm-sandbox-test (the hostile probe test must keep passing, never quarantined), RtEngine.h, Main.cpp audio callback, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/native/pluginHostNative.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native before the last commit

## Goal
Make a VST3 plugin load inside the Less-Privileged AppContainer (the Sandboxed default). Measured in DAW-E3 (2026-11-10, Windows 11 26300): mm-plugin-host.exe starts inside the LPAC from a staged Mirage-owned folder with the container ACE and maps its region, but loading the plugin module fails with Win32 error 5 (ERROR_ACCESS_DENIED) â€” with and without job UI limits, with static or dynamic CRT in the plugin. The test currently only requires a clean, reported refusal ("KNOWN-LIMIT" line). Security-sensitive: senior-engineer (sonnet) reviews the written fix design before implementing.

## Checkpoints
1. Find the denied object: e.g. Process Monitor-free method inside the test (LoadLibraryEx with LOAD_LIBRARY_AS_DATAFILE on the module vs. full load; enumerate the stub's imports and LoadLibraryEx each from inside the container; check the ACL of each dependency for ALL RESTRICTED APPLICATION PACKAGES vs ALL APPLICATION PACKAGES; check the staged files really carry the container ACE after copy). Record the evidence. Done when: the report names the denied file/object with the measured error per candidate.
2. Design note in docs/security/plugin-threat-model.md (section "Host: loading in the LPAC"): the fix (e.g. grant the container read/execute on additional Mirage-owned copies only, never on system or user folders; or a documented capability) and what it does NOT weaken (T1-T7 still pass). senior-engineer review. Done when: note + verdict in the report.
3. Implement; the sandboxed run in mm-plugin-host-test runs the full real-time + crash test (ready, 0.5 x input, kill -> dry, restart) and the KNOWN-LIMIT line is gone; the hostile probe test still passes. Done when: both tests PASS with output quoted.
4. Report, CODEX-LOG line, STATE, Status done; update the compatibility matrix (section 9) for the stub.

## Manager decisions (made by the builder in DAW-E3, keep them)
- Plugins are Sandboxed by default; Trusted only after the confirmed warning, never in protected projects/sessions (policy.ts). Do not change these rules to make loading work.
- The host gets only its two inherited handles (region, event) and the plugin path; no extra handles, no pipes, no key material.
- Never grant the container access to user folders or system folders; only Mirage-owned staging copies.
- Commit rule: "1.6.11 plugins: DAW-E3c ... (claude-opus)" with Co-Authored-By line.

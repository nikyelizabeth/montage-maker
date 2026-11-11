## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: RH-2b-sandbox-hash-network-cleanup cp1-5
Done: cp1 binary integrity, cp2 network-allowed launch (measured), cp3 stale containers, cp4 subject store, cp5 report/log
Next action: none — task done; follow-up 3519c-RH-2c-network-allowed-loopback queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG line for RH-2b
Model: opus
Agents: claude-opus
Id: RH-2b-sandbox-hash-network-cleanup
Release: 1.6.11
Lane: A
Size: medium
Depends: RH-2-plugin-security (done, b78e9033)
Owns: native/audio-service/src/Sandbox.h, native/audio-service/test/sandbox_probe.cpp, native/audio-service/test/sandbox_test.cpp, native/audio-service/CMakeLists.txt, src/shared/sandbox/, test/pluginSandboxPolicy.test.ts, test/native/pluginSandboxNative.test.ts, docs/security/plugin-threat-model.md, native/audio-service/README.md
Must-not-touch: RtEngine.h / Main.cpp audio callback, src/main (no app wiring yet: DAW-E2/E3 do that), stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginSandboxPolicy.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native + npm run build before the last commit

## Goal
Close the RH-2 gaps the threat model lists that do not need a plugin host (docs/security/plugin-threat-model.md section 7), so DAW-E2/E3 get a complete boundary.

## Checkpoints
1. Binary integrity: `Sandbox.h` gets `sha256File(path)` (BCrypt, no new dependency) and `launch` takes an optional `expectedSha256`; mismatch = refuse to launch (fail closed). Done when: mm-sandbox-test PASS "launcher refuses a host exe whose hash differs" and "launches when it matches" (copy the probe, flip one byte in a second copy).
2. Network-allowed Sandboxed launch: decide by measurement whether LPAC + `internetClient` can open a socket at all (probe mode `socket` = WSAStartup + socket() only, no outside traffic). If it cannot, record "network allow requires plain AppContainer + internetClient" and make `launchPolicy()` say so (e.g. `lessPrivileged: false` only when network is allowed), with the loopback probe still blocked in that mode or the gap documented. Done when: test lines for both modes PASS/INFO and the doc's T3 row states the measured result.
3. Stale containers: `removeStaleContainers(keepNames)` helper (enumerate is not available: keep a list in the policy store instead) and a pure `staleContainerNames(subjects, previousNames)` in policy.ts. Done when: policy test covers update (old hash name stale) and uninstall.
4. Persisted subject store format: pure `normalizeSubjects(json)` in src/shared/sandbox (bounded, unknown fields kept, bad entries dropped to Sandboxed defaults, never upgrades trust, network allow dropped when hash missing). Done when: policy tests for malformed/oversized/hostile input PASS.
5. Report planning/reports/RH-2b-sandbox-hash-network-cleanup.md, CODEX-LOG line, STATE, Status done.

## Manager decisions (already made in RH-2, keep them)
- Sandboxed = Less-Privileged AppContainer per plugin id + binary hash; plain AppContainer reached a loopback listener with the firewall on (measured 2026-11-10), so it is not used for offline plugins.
- `PROCESS_CREATION_CHILD_PROCESS_RESTRICTED` stays off (kills AppContainer start on build 26300); Job ActiveProcessLimit = 1 blocks children.
- Host exe is copied into a Mirage-owned folder that gets the container ACE; user folders are never re-ACL'd; files only via the broker.
- Trusted = DISABLE_MAX_PRIVILEGE token, refused in protected projects and while a protected profile is unlocked.
- Clipboard is not probed (would read the user's live clipboard).
- Commit rule: "1.6.11 plugins: RH-2b ... (claude-opus)" with Co-Authored-By line.

# RH-2-plugin-security: plugin threat model + containment boundary

Agent: claude-opus
Result: done (follow-up planning/queue/3519b-RH-2b-sandbox-hash-network-cleanup.md for the gaps that need no plugin host)

Journey status: no creator journey changes. Nothing in the app hosts or launches plugins yet; this is the boundary DAW-E2/E3 (VST3 scan/hosting) build on. No journey stage regressed (full npm test, test:native, build below).

## What and why
RH-2 asks for the security boundary BEFORE plugin hosting. Touched modules: audio (native/audio-service: new `src/Sandbox.h`, two test programs, CMake targets), core (src/shared: new `sandbox/policy.ts`), tools (build-native.mjs output list), tests, docs (security).
- `docs/security/plugin-threat-model.md`: untrusted code kinds, assets, attacks T1-T11 with the control and the test for each, trust levels, network allow, protected projects, what is NOT covered (macOS/Linux designed only, T8/T10 not probed, host-binary hash check, stale containers, app wiring), one-boundary API, compatibility matrix, change rules. Linked from docs/SECURITY.md.
- `src/shared/sandbox/policy.ts` (pure): Sandboxed default / Trusted only with the exact confirmed warning / Blocked; quarantine on crash or violation; network allow bound to the binary hash, revocable, never in protected projects; grants refused for drive roots and anything inside or containing a deny root (Mirage data, keys, projects); protected projects: `sandboxed-only` default, `built-in-only`, never `any`; Trusted refused while a protected profile is unlocked; `launchPolicy()` = native launch request; `brokerAllows()` for Electron-side consumers (browser sources); container name per plugin id + binary hash. Kinds: vst3, ofx, extension, browser-source.
- `native/audio-service/src/Sandbox.h` (Win32, no JUCE, never on the audio thread): Less-Privileged AppContainer, Job Object (1 process, memory cap, UI limits, kill on close, die on unhandled exception), strict-handle / no-extension-point / no-remote-image mitigations, explicit inherited-handle list, cwd = the exe's own folder, fail closed (terminate if job assignment fails). Trusted = `DISABLE_MAX_PRIVILEGE` token + job. Broker: syntactic refusal (non-drive, streams), open with `FILE_FLAG_OPEN_REPARSE_POINT` + `FILE_SHARE_READ`, disk file only, no dirs/reparse points, final path of the held handle vs deny roots first then grant roots (re-resolved per request), read-only `DuplicateHandle` into the child; length-prefixed control pipe with a 64 KiB cap, violations counted.
- Hostile fixture `test/sandbox_probe.cpp` (never shipped) and `test/sandbox_test.cpp` (`mm-sandbox-test`): one probe run per attack under Sandboxed, plus Trusted/listed-handle CONTROL runs proving each attack works when not contained.

## Review (senior-engineer, sonnet, once for the design)
Verdict "proceed with changes". Accepted: copy the host exe into an owned folder and ACL only that (never user folders); reparse-safe broker (OPEN_REPARSE_POINT, disk-only, SHARE_READ only, stream refusal, final-path re-resolution); dedicated length-prefixed control pipe, not stdout; container per plugin + binary hash; fail closed on job assignment; deny roots refused at grant time; Trusted refused while a protected profile is unlocked and its exposure (files, network, VM_READ of Mirage processes) stated plainly; doc status corrected. Deferred to 3519b: host-binary hash check, stale container cleanup. Not done: clipboard probe (it would read the user's live clipboard; recorded in the doc).

## Codex decisions (measured, safest option)
1. A plain AppContainer without capabilities still connected to a 127.0.0.1 listener with the Windows Firewall ON (INFO line in the output). Switched Sandboxed to the Less-Privileged AppContainer (`PROCESS_CREATION_ALL_APPLICATION_PACKAGES_OPT_OUT`), which blocks it. Whether LPAC + internetClient can still use the network (network-allowed plugins) is untested -> 3519b cp2.
2. `PROCESS_CREATION_CHILD_PROCESS_RESTRICTED` + AppContainer: process dies at start with STATUS_ACCESS_DENIED (0xC0000022) on Windows 11 build 26300 (bisected: only that attribute). Off; child processes blocked by Job ActiveProcessLimit = 1 (T4 PASS). The test prints an INFO line each run.
3. Inherited cwd under the user profile also gave 0xC0000022; the launcher sets cwd to the exe's own folder.
4. Low-integrity restricted-token profile not offered: it blocks only writes up, not reads/network (fails T1/T3).
5. test/polySynthNative.test.ts staleness check counted any newer header in src/; the new Sandbox.h (not a synth input) made it report a stale binary that no build relinks (`touch` is refused in this session). Excluded Sandbox.h by name; the check still covers every synth header.

## Tests (real output)
- Hostile probe, `node --import ./test/ts-hooks.mjs --test test/native/pluginSandboxNative.test.ts` after `npm run build:native`:
```
PASS sandboxed launch - exit 0
INFO child-process mitigation + AppContainer: noop exit 3221225794 (0 = usable)
PASS T1 sandboxed read of secret file blocked - exit 20
PASS T1 control: trusted read of secret works - exit 10
PASS T1 sandboxed direct read of granted file blocked (broker only) - exit 20
PASS T2 broker grants file in granted folder - exit 10
PASS T2 broker refuses secret (violation counted) - exit 20
PASS T2 broker refuses .. traversal - exit 20
PASS T2 broker refuses deny root inside a grant - exit 20
PASS T2 broker refuses alternate data stream - exit 20
PASS T2 broker refuses a directory - exit 20
PASS T2 broker refuses junction out of grant - exit 20
PASS T2 control: junction really leads to the secret - exit 10
INFO Windows Firewall enabled for all active profiles: yes
PASS T3 sandboxed loopback connect blocked - exit 20
PASS T3 control: trusted connect works - exit 10
PASS T4 sandboxed child process blocked - exit 20
PASS T4 control: trusted with children allowed spawns - exit 10
PASS T4 trusted without children allowed is limited by the job - exit 20
PASS T5 sandboxed leaked handle unusable - exit 3221225480
PASS T5 trusted: unlisted handle not inherited - exit 20
PASS T5 control: listed handle is inherited - exit 10
PASS T6 sandboxed OpenProcess(host) blocked - exit 20
PASS T6 control: trusted can open host (documented) - exit 10
PASS T7 sandboxed 512 MB over 256 MB cap blocked - exit 20
PASS T7 control: 64 MB under cap works - exit 10
PASS launcher refuses sandboxed + child processes
PASS launcher refuses bad container name
PASS launcher refuses non-inheritable handle list entry
ALL PASSED
```
  (plus 4 setup PASS lines; 3221225480 = STATUS_INVALID_HANDLE from strict handle checks.)
- Policy: `test/pluginSandboxPolicy.test.ts` 10/10 pass.
- `npm run typecheck`: clean. `npm run lint:boundaries`: WARN baseline unchanged (no new violations; ratchet ok). `npm run docs:map` regenerated.
- Full `npm test`: tests 3260, pass 3258, fail 1, skipped 1. The failure: `polySynthNative.test.ts` "native test binary is stale: run npm run build:native" (decision 5); after the fix that test passes 1/1.
- `npm run test:native` file set (incl. the new sandbox test): tests 72, pass 72, fail 0.
- `npm run build`: OK.
- In-app harness: not applicable (no UI).

## Compatibility matrix
See the threat model section 9: probe = all attacks blocked; no free/test VST3 plugin can be hosted until DAW-E3 -> "untested".

## Commits
- b78e9033 cp1-2 (code, tests, docs, MAP)
- report commit (this file, CODEX-REPORT, CODEX-LOG, STATE, Status done, queue 3519b)

## Follow-ups
- planning/queue/3519b-RH-2b-sandbox-hash-network-cleanup.md: host-binary SHA-256 check (fail closed), network-allowed LPAC measurement, stale container cleanup, persisted subject store normaliser.
- DAW-E2/E3/E4 must wire it: persist subjects per profile, prompts for network allow and Trusted elevation (use TRUSTED_WARNING), the protected-project `pluginPolicy` setting in project files (G4 format change), quarantine UI, and launching the host only through `mmsb::launch` + `serveBroker` off the audio/main threads.
- macOS/Linux containment: designed, not implemented (Windows-only product).

## Deviations
- Commit subject says "1.6.11 plugins" (task Release line is 1.6.11; the task's own commit rule text still said 1.6.10).
- Deleting files: none needed.

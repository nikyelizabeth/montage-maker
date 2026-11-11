# RH-2c-network-allowed-loopback

Agent: claude-opus
Result: done

Journey status: no journey stage changes (native launcher + shared policy only; nothing in the app launches plugins yet).

## What and why
RH-2b measured that a network-allowed plugin (plain AppContainer + internetClient, because LPAC cannot create sockets) reaches
127.0.0.1 listeners (threat model T3 gap). This task closes that gap where Windows allows it and bounds it everywhere else.

Touched modules: native/audio-service (src/Sandbox.h, test/sandbox_test.cpp, README), src/shared/sandbox/policy.ts,
docs/security/plugin-threat-model.md (T3, 5.1, 7), test/pluginSandboxPolicy.test.ts, docs/MAP.md (regenerated).

## Checkpoint 1: design + review
Design note: threat model section 5.1. Choice **(c)**: (a) a per-launch WFP block attempted on every network-allowed launch, with the
outcome reported, plus (b) prompt text that always says local services are reachable.
senior-engineer (Sonnet) verdict: **approve with changes**. Taken:
- Use the loopback flag condition (`FWPM_CONDITION_FLAGS` & `FWP_CONDITION_FLAG_IS_LOOPBACK`) instead of address ranges. This also covers this PC's own LAN addresses.
- `loopbackBlocked` is true only after the whole transaction commits.
- Fail-closed option `requireLoopbackBlock`.
- The prompt names local services; `loopbackStatusText(blocked)` shows the real result.
- Filters are added before `ResumeThread`, and the engine handle is closed on every failure path.
- `closeLaunched` closes the job (kill on close), waits for the process, then removes the filters.

Deferred:
- An elevated test of filter precedence and the own-LAN-address case.
- Host-brokered network.

## Checkpoint 2: implementation + measurement
- `Sandbox.h` `blockLoopbackFor(packageSid, code)`:
  - `FwpmEngineOpen0` with a `FWPM_SESSION_FLAG_DYNAMIC` session, one transaction.
  - Its own sublayer (random GUID, weight 0xFFFF).
  - BLOCK filters at ALE_AUTH_CONNECT_V4/V6 and ALE_AUTH_RECV_ACCEPT_V4/V6, conditions ALE_PACKAGE_ID = container SID + IS_LOOPBACK.
  - Nothing persistent; no firewall settings or profiles touched. Links `fwpuclnt` via `#pragma comment`.
- `launch`: when `sandboxed && internetClient` it calls `blockLoopbackFor` while the child is suspended. The result goes to `Launched.wfpEngine`, `loopbackBlocked` and `loopbackError`. With `requireLoopbackBlock` it terminates and refuses the launch if the filters could not be added.
- `policy.ts`:
  - New `NETWORK_ALLOW_WARNING`: the plugin can send data anywhere on the internet and reach services running on this computer; it still cannot read your files.
  - New `loopbackStatusText(blocked)`.
  - `allowNetwork(s, confirmedWarning)` now refuses unless the exact prompt is passed back, like `elevateToTrusted`.

**Measured (2026-11-11, Windows 11 build 26300, unelevated):** WFP refuses with code 5 (access denied). As the task specifies, the fallback is (b):
the gap stays open for normal use, bounded by the prompt and the reported `loopbackBlocked = false`. The test line
"T3 network-allowed mode: loopback connect blocked" is written but runs only when the filters are in place (elevated). This run took the
measured branch:
```
INFO T3 network-allowed mode: WFP loopback filters NOT added (code 5, 5 = access denied: needs an administrator token); loopback connect REACHED. Gap stays open; the network-allow prompt says so (policy.ts NETWORK_ALLOW_WARNING)
PASS T3 network-allowed mode without WFP: launch proceeds and reports loopbackBlocked=false with the error - exit 10
PASS T3 requireLoopbackBlock refuses the launch when the filters cannot be added (fail closed) - exit 65535 loopback block required but WFP filters could not be added (5)
PASS T1 network-allowed mode: read of secret file blocked - exit 20
PASS T6 network-allowed mode: OpenProcess(host) blocked - exit 20
PASS T4 network-allowed mode: child process blocked - exit 20
...
ALL PASSED
```
All RH-2b lines still pass.

Codex decision: a network-allowed launch fails open on WFP by default (reported, never assumed). The user already allowed "send data
anywhere", which is the larger exposure, and failing closed would make network allow unusable for every unelevated user. Callers that
must not run without the block set `requireLoopbackBlock`.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/pluginSandboxPolicy.test.ts`: tests 17, pass 17, fail 0 (new: "network allow needs the exact confirmed prompt, which says local services are reachable (RH-2c)").
- `npm run build:native`: ok. `test/native/pluginSandboxNative.test.ts`: mm-sandbox-test ALL PASSED.
- `npm test`: tests 3790, pass 3787, fail 0, skipped 3.
- `npm run test:native`: tests 83, pass 82, fail 0, skipped 1 (real ASIO open, needs MM_ASIO_OPEN=1).
- `npm run build`: ok. `npm run docs:map`: regenerated (1677 files).
- In-app checks: none. There is no UI; nothing in the app launches plugins yet.

## Not covered / follow-ups (recorded in threat model section 7)
- The elevated WFP path is untested: filter precedence over other sublayers' permit filters, connect blocked, own-LAN-address connect blocked. Agent sessions cannot elevate.
- `PluginHostSupervisor.h` (not in this task's Owns) closes only process and job. It never sets `internetClient`, so no WFP engine is created there today. The DAW-E wiring of network allow must switch it to `closeLaunched` and show `loopbackStatusText(launched.loopbackBlocked)`.
- Closing the gap for unelevated users needs a privileged helper (a new process/service, which is an owner gate) or host-brokered plugin network. Neither is queued.
- Mirage's own loopback listeners (threat model 5.1) are reachable by a network-allowed plugin:
  - the local AI server (per-start API key);
  - the extraction proxy (refuses local/private targets);
  - DevTools ports in isolated test runs only.

No follow-up queue file: the task's scope (design, implement, fall back to (b) when unelevated) is complete. The remaining items above are
either elevated-only measurements or belong to the DAW-E wiring tasks.

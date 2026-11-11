## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: RH-2c network-allowed loopback (claude-opus)
Done: 1, 2 (measured unelevated -> fallback b), 3
Next action: none; task done (report planning/reports/RH-2c-network-allowed-loopback.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RH-2c-network-allowed-loopback
Release: 1.6.11
Lane: A
Size: small
Depends: RH-2b-sandbox-hash-network-cleanup (done)
Owns: native/audio-service/src/Sandbox.h, native/audio-service/test/sandbox_test.cpp, native/audio-service/test/sandbox_probe.cpp, native/audio-service/CMakeLists.txt, src/shared/sandbox/, test/pluginSandboxPolicy.test.ts, test/native/pluginSandboxNative.test.ts, docs/security/plugin-threat-model.md, native/audio-service/README.md
Must-not-touch: RtEngine.h / Main.cpp audio callback, src/main, Windows Firewall settings of this PC, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginSandboxPolicy.test.ts test/native/pluginSandboxNative.test.ts (after npm run build:native); full npm test + npm run test:native + npm run build before the last commit

## Goal
RH-2b measured (2026-11-11, build 26300): LPAC cannot create sockets even with internetClient, so a network-allowed plugin runs as plain
AppContainer + internetClient, and that mode REACHES a 127.0.0.1 listener (threat model T3 gap). Close or bound that gap.

## Checkpoints
1. Design note (threat model T3 + section 5): options (a) per-launch WFP filter blocking 127.0.0.0/8 and ::1 for the container SID
   (FWPM_CONDITION_ALE_PACKAGE_ID, dynamic session so it disappears with the process owner), (b) leave loopback reachable and say so in the
   network-allow prompt text in policy.ts, (c) both. senior-engineer review of the written design first (security-sensitive). Done when: the note
   names the choice and the review verdict.
2. If (a): implement in Sandbox.h as a helper used by launch when `internetClient` is set; no persistent filter, no firewall setting changes.
   Done when: mm-sandbox-test PASS "T3 network-allowed mode: loopback connect blocked" and the RH-2b lines still pass. If WFP needs admin and fails
   unelevated, record it measured and fall back to (b).
3. Report planning/reports/RH-2c-network-allowed-loopback.md, CODEX-LOG line, STATE, Status done.

## Manager decisions (already made in RH-2/RH-2b, keep them)
- Offline Sandboxed = LPAC; network-allowed = plain AppContainer + internetClient (`LaunchPolicy.lessPrivileged = false` only then).
- Never change Windows Firewall settings or profiles of this PC; never contact outside hosts in tests (loopback listener + socket() only).
- Protected projects never get a network allow.
- Commit rule: "1.6.11 plugins: RH-2c ... (claude-opus)" with Co-Authored-By line.

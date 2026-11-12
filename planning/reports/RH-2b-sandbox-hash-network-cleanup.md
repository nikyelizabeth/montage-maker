# RH-2b-sandbox-hash-network-cleanup

Agent: claude-opus
Result: done

Journey status: no journey stage changes (native launcher + shared policy only; nothing in the app launches plugins yet — DAW-E2b/E3c wire it).

## What / why
Closes the RH-2 gaps from docs/security/plugin-threat-model.md section 7 that need no plugin host, so DAW-E2/E3 get a complete boundary.
Touched modules: `native/audio-service/src/Sandbox.h` (launcher), `native/audio-service/test/sandbox_probe.cpp` + `sandbox_test.cpp`,
`native/audio-service/CMakeLists.txt`, `src/shared/sandbox/policy.ts` (pure policy), tests, threat model, audio-service README, docs/MAP.md (regenerated).

1. **Binary integrity.** `sha256Handle`/`sha256File` (BCrypt SHA-256, no new dependency; `#pragma comment(lib, "bcrypt.lib")` so every includer links).
   `LaunchRequest.expectedSha256`: when set, `launch` opens the exe with share READ only (no writer, no rename/delete), hashes through that handle
   and keeps it locked until `CreateProcess` returned, so the mapped image is the hashed one. Mismatch, malformed value or unreadable exe = refuse (fail closed).
   Empty = not checked (existing callers unchanged, e.g. PluginHostSupervisor).
2. **Network-allowed launch, measured** (probe mode `socket` = WSAStartup + socket() only; `net` = connect to the test's own 127.0.0.1 listener; no outside host):
   | Token | socket() | loopback connect |
   |---|---|---|
   | LPAC, no capabilities | refused | blocked |
   | LPAC + internetClient | **refused** | blocked |
   | plain AppContainer + internetClient | works | **REACHED** |
   => network allow requires plain AppContainer + internetClient. `LaunchPolicy.lessPrivileged` added: `true` for offline sandboxed, `false` only when
   network is allowed (and never in a protected project, which drops the allow). In that mode T1 secret read, T4 child process and T6 OpenProcess(host)
   are asserted blocked. **Gap documented**: loopback services on the PC are reachable by a network-allowed plugin (threat model T3 + section 5/7).
3. **Stale containers.** Native `removeStaleContainers(remembered, keep)` (only `MontageMirage.*` names, returns what it removed) + `containerExists`.
   Pure `staleContainerNames(subjects, previousNames)` and `rememberContainerNames(subjects, previous)` (persist before launching; bounded to 4096,
   live names never forgotten). Blocked/quarantined subjects keep their container (its storage holds plugin settings).
4. **Persisted store.** `normalizeStore(json)` / `normalizeSubjects(json)`: format `{ version: 1, subjects, knownContainers, ...unknown }`; bounded
   (8 MiB text, 4096 subjects, 256 roots each, 1024-char text); entries without usable id/kind/hash dropped; other bad fields fall back to Sandboxed
   defaults; trust never upgraded (only exact `'trusted'`; an unreadable quarantine stays a quarantine); network allow kept only for the current
   binary hash; grants re-normalised, drive roots dropped; unknown fields kept; `__proto__` ignored; duplicate ids: first wins.

## Decisions (Codex decision = safest option)
- Invalid trust string -> `sandboxed` (the default for any newly found plugin); invalid quarantine record -> quarantined ("unreadable quarantine record").
- Network-allowed = plain AppContainer rather than refusing network entirely: the task asked for this outcome when LPAC cannot open sockets; the loopback reach is recorded as an open gap rather than claimed closed.
- Container cleanup never touches names outside `MontageMirage.`.
- Hash lock uses share READ only; CreateProcess still opens the image (measured: matching-hash launch exits 0).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginSandboxPolicy.test.ts`: tests 16, pass 16, fail 0.
- `test/native/pluginSandboxNative.test.ts` (after `npm run build:native`): mm-sandbox-test ALL PASSED, new lines include
  `PASS T3 LPAC + internetClient cannot create a socket (network allow needs plain AppContainer) - exit 20`,
  `PASS T3 network-allowed mode (AppContainer + internetClient) can create a socket - exit 10`,
  `PASS T1 network-allowed mode: read of secret file blocked - exit 20`, `PASS T6 network-allowed mode: OpenProcess(host) blocked - exit 20`,
  `PASS T4 network-allowed mode: child process blocked - exit 20`,
  `PASS sha256File matches the FIPS 180-2 'abc' vector`, `PASS launches when the host exe hash matches - exit 0`,
  `PASS launcher refuses a host exe whose hash differs - host exe hash does not match the approved binary`,
  `PASS control: the tampered exe itself runs without a hash check - exit 0`, `PASS launcher refuses a malformed expected hash`,
  `PASS removeStaleContainers deletes only remembered names not kept - 1`, `PASS stale container gone, kept container still there`.
- `npm run typecheck`: clean. `npm test`: tests 3789, pass 3786, fail 0, skipped 3. `npm run test:native`: tests 83, pass 82, fail 0, skipped 1
  (ASIO open, needs QUIET). `npm run build`: ok. `npm run build:native`: ok. `npm run docs:map`: regenerated (1677 files).
- No in-app checks (no UI).

## Follow-ups
- 3520b DAW-E2b (already queued, depends on this): use `rememberContainerNames` + `staleContainerNames` + native `removeStaleContainers`, and `normalizeStore` for the subject store; pass `expectedSha256` on every launch and hash the plugin binary itself the same way.
- 3519c (queued by this task): network-allowed loopback gap — measure/design closing it (per-container WFP block of 127.0.0.0/8 / ::1, or prompt text + Mirage's own services off loopback). Needs a senior-engineer review before any WFP code.
- Review: qa-engineer not run (not a stage end); senior-engineer not needed (no new architecture; helpers inside the existing RH-2 launcher).

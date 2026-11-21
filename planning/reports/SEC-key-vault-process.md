# SEC-key-vault-process: checkpoints 1, 2a (complete) and 2b
Agent: Claude
Result: partial (cp1, cp2a, cp2b done; cp3 and cp4 remain, Status stays ready)

## Checkpoint 1: senior-engineer design review (sonnet): verdict APPROVE WITH CONDITIONS
Approved by the manager 2026-11-14 (planning/approvals/SEC-key-vault-process-cp1-APPROVED.md). Blockers: (1) keyFor returns raw Buffers, replace with handleFor behind one CryptoBackend; (2) appKey must become a handle; (3) JS fallback never silent; (4) do not copy the audio-service pipe pattern (no DACL/PID check).

## Checkpoint 2a (complete)
CryptoBackend + handleFor, all keyFor callers migrated, app key as handle, raw-key lint ban (test/rawKeyBan.test.ts). Details in CODEX-TASK STATE history and git log.

## Checkpoint 2b: vault skeleton, authenticated pipe, benchmark
Touched modules: new `native/vault/` (standalone CMake project, Windows CNG only, no JUCE/FFmpeg/plugins/web/network, no third-party code), new `src/main/vaultClient.ts`, `scripts/build-vault.mjs` + `npm run build:vault`, `.gitignore`, `test/vaultClient.test.ts`, `docs/MAP.md` regenerated. Not wired into the app, installer or build:native yet (no behaviour change anywhere). No change to MMENC2, wrap formats, DomainWrap or KDF params.
- Pipe: random per-launch name (hex arg validated), `FILE_FLAG_FIRST_PIPE_INSTANCE` (no squatting), one instance, `PIPE_REJECT_REMOTE_CLIENTS`, protected DACL granting only the current user SID, `GetNamedPipeClientProcessId == --parent`.
- Auth: 32-byte launch secret over the child's stdin (not argv); first frame must be HELLO with HMAC proof, the vault answers with its own HMAC proof so a spoofed server fails on the client. Any op before HELLO gets `notAuthenticated` and the session is dropped.
- Handles: opaque random u64; keys in a `VirtualLock`ed slab (PING reports `keysLocked`, never silently weaker); revoke wipes; vault wipes and exits when the client disconnects or the parent dies.
- Ops: hello, ping, importKey, revoke, sealChunk, openChunk (HKDF-SHA256 file key, AES-256-GCM; nonce and AAD passed by caller so the format logic stays in chunked.ts). One-entry per-file key cache, destroyed on revoke/exit.
- Client is synchronous (blocking pipe I/O) so a vault backend can implement the existing synchronous CryptoBackend; pipelined `sealChunks`/`openChunks` (window 8 x 64 KiB, all-or-nothing, pipe stays in sync after a failure).

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/vaultClient.test.ts`: 5 pass, 0 fail.
Throughput (64 KiB chunk open, this PC, not QUIET): `vault open: single 290 MB/s, pipelined x8 577 MB/s; JS open 820 MB/s`. A single synchronous round trip is just under 300 (compute + copies; ping round trip is 27 us); the 300 MB/s budget is met by the pipelined path that cp3's reader must use. Recorded as a cp3 requirement.
`npm run typecheck`: clean. Full `npm test`: tests 4994, pass 4987, fail 0, skipped 7. `npm run docs:map:check` was stale, regenerated.
The tests skip (with a message) if mm-vault.exe is not built; this PC built it with `npm run build:vault`.

## Decisions
- Standalone CMake project (not added to the JUCE audio-service build) to keep the vault minimal and the release build untouched until it ships in the installer.
- Sync client rather than async: matches the existing sync CryptoBackend interface; main thread blocks the same as the JS crypto does today.

## Not done / residual
- cp3: VaultCryptoBackend, pipelined reads in chunked.ts, wrap/unwrap/KDF in the vault (Argon2/scrypt licences into docs/DEPENDENCIES.md), KAT on a corpus of existing MMENC2 files, explicit logged JS-fallback choice at unlock, strict-vault setting off by default.
- cp4: process DACL (VM_READ etc.), residual risk documentation. Hardening (s3g) is separate.
- A vault whose parent exits while serving calls `ExitProcess` from the watchdog thread without synchronising with the worker; acceptable because the process is ending and keys are zeroed first, noted for cp4 review.
- Manager: delete `test/vaultPing.scratch.test.ts` (placeholder; agents cannot delete files).
Follow-up queue file: none (task continues from STATE).

## Closure (2026-11-21, Agent: Claude)
Result: done. Stale re-promotion: cp3 and cp4 shipped after this report was written (cp3-a c412d02af, KDF/wrap fa69dad82/33ff6552f, cp4 DACL 12d3581d2, KDF worker fd4b1dad9, wiring d0cffd808, slab wrap 8d40a0826). On HEAD: vaultClient, vaultBackend, generateLease, vaultKdfWorker, startVault = 20 tests, 19 pass, 0 fail, 1 opt-in bench skip. No code change. Real main/audio-service crash scan stays queued as 3710a.

## Commits
See git log (subject ends with `(Claude)`).

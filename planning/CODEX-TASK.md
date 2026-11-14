## STATE (updated 2026-11-14 by Claude, cp5a Argon2 worker)
Last commit: see git log (cp5a: vault KDF on a worker thread)
cp5a DONE (2026-11-14 Claude): VaultClient shares the single pipe between the control thread and a lazily started eval'd worker thread under an Atomics lock (every exchange, incl. pipelined chunks, takes it; no interleaving); argon2idAsync/scryptAsync run the KDF on the worker (frame transferred, zeroed after write); VaultCryptoBackend.kek is async so unwrapLease/wrapWith no longer block the main event loop; vault server unchanged (still one client, so no new auth surface). Design decision (no senior-engineer: worker thread in an existing process, no new process/IPC surface): a control-thread vault call made while a KDF runs waits for it (same as before, never worse). test/vaultKdfWorker.test.ts 2/2 (equals sync path, event loop ticks during Argon2id, 20 interleaved calls, refusal surfaces as VaultError); vault*/cryptoBackendWrap/keyringVault 20 tests 19 pass 1 bench skipped; full npm test 5044 tests/5036 pass/0 fail/8 skipped; typecheck clean. Remaining: (a) app-key-from-vault (needs senior-engineer design once), debugger polling, dump exclusion.
cp3-b-1 DONE: `cryptoBackend` is now a facade (installCryptoBackend swaps the implementation, refuses while any handle is live, logs every swap); src/main/vault/selectBackend.ts selectCryptoBackend launches mm-vault, installs VaultCryptoBackend, and falls back to JS ONLY when confirmJsFallback (explicit unlock-prompt choice) returns true, else throws; test/selectBackend.test.ts 3/3; recordingLock test follows the facade; full npm test 5025 tests/5015 pass/2 fail (homeProjectFiles perf under load, passes solo 16 ms; recordingLock fixed, 14/14)/8 skipped; typecheck clean. NOT yet wired into app startup/unlock (needs the unlock-prompt UI choice + exe packaging path).
Manager 13:36 urgent item DONE: throughput budget now runs only with MM_VAULT_BENCH=1 (npm run bench:vault: single 248 MB/s, pipelined x8 512 MB/s, JS 714 MB/s, budget passes); npm test keeps a pipelined openChunks correctness test; full npm test 5022 tests/5014 pass/0 fail/8 skipped; typecheck clean.
Done: checkpoint 1; cp2a part 1 (src/main/vault/cryptoBackend.ts, Keyring.handleFor, revoke on lock, test/cryptoBackend.test.ts); cp2a part 2a (chunked.ts encryptChunked/decryptChunked/encryptFile/reencryptFile/ChunkedWriter/EncryptedReader/decryptFile take a handle or raw key; keyFor callbacks may return a handle; interop test); cp2a part 2b-1 (all src/main/library/* keyFor sites -> handleFor; journal, copy, store, sealedOutput types take DomainKey; CryptoBackend.derive for the vector sub-key; typecheck clean; library/vectors/protect/streams tests 60/60)
Also done: cp2a part 2b-2 (proxies, jobs, projects+projectFile, audioPeaks, audioSources, embedder, index.ts -> handleFor; 64 tests pass).
Also done: cp2a part 2b-3a (protectedAudioKey returns a handle; audioProtectionCopy, recordingProtectionCopy, derivedAudio.encryptedDest, audioRender.encryptedSink take DomainKey; CryptoBackend.sealDirect/openDirect; crypto.ts encryptBuffer/decryptBuffer accept a handle (BufferKey); typecheck clean; 34 audio-protection tests + cryptoBackend 6/6 pass).
Also done: cp2a part 2b-3b-i (CryptoBackend.lease/leaseCopy/release: a lease survives revoke until released; recordingStore TakeWriter.pinKey now holds a lease, wiped on finish/abandon; Protection.key/domainKey return BufferKey; midiRecordingStore uses handles with sameAuthority; audioIpc project domain -> handleFor; typecheck clean; cryptoBackend + audioRecording + recordingStore + midiRecordingStore tests 36/36).
Also done: cp2a part 2b-3b-ii-b (storage, projectPreviews, workspaceWindows (epoch token), settings, updates, pluginScanIpc/trackPreset CacheCrypto, chat fileIo, audioIpc, index.ts -> getDataKeyHandle; crypto.subKey accepts a handle via backend.derive, parity test; full npm test 4973 pass/0 fail/7 skipped; only security.ts + keyring.setAppKeySource still use the raw key).
Also done: cp2a part 2b-3b-ii-a (projectCoverKey returns a KeyHandle; security.getDataKeyHandle() adopts the data key under the app domain, revoked in forgetKey; audioIpc recording protection uses it; full npm test 4972 pass/0 fail/7 skipped).
Also done: cp2a lint-ban (test/rawKeyBan.test.ts: raw .keyFor()/getDataKey only in keyring.ts, security.ts, index.ts setAppKeySource; full npm test 4988 tests/4981 pass/0 fail/7 skipped; typecheck clean). cp2a complete.
Also done: cp2b (native/vault/ standalone CMake project, `npm run build:vault`; mm-vault.exe: per-launch random pipe, user-SID-only DACL, FIRST_PIPE_INSTANCE, client PID == parent check, mutual HMAC proof of a stdin secret before any op, locked key slab, HKDF+AES-GCM seal/open, revoke, exits and wipes when the client or parent goes; src/main/vaultClient.ts sync client with pipelined sealChunks/openChunks; test/vaultClient.test.ts 5/5: cross-backend KAT vs JS, tamper/revoke, unauthenticated refusal, no orphan, throughput single 290 MB/s, pipelined x8 577 MB/s vs JS 820; full npm test 4994 tests/4987 pass/0 fail/7 skipped; typecheck clean; docs:map regenerated).
Also done: cp3-a (native ops DERIVE/SEAL_DIRECT/OPEN_DIRECT/DUP in mm-vault; vaultClient derive/sealDirect/openDirect/dup; src/main/vault/vaultBackend.ts VaultCryptoBackend implements the full CryptoBackend incl. leases, same epoch/revoke semantics, adopt idempotent per buffer; test/vaultBackend.test.ts 2/2 byte parity vs JsCryptoBackend; typecheck clean; full npm test: only vaultClient throughput budget failed under 8-way load (283 vs 300 MB/s), passes solo on a quiet PC at 506 MB/s, logged in docs/FLAKY.md).
cp3-b-2a DONE: src/main/vault/startVault.ts (vaultEnabled MM_KEY_VAULT=1, vaultExePath, startVaultIfEnabled) called in index.ts whenReady before keyring.setAppKeySource, with a Quit / Continue-without-vault dialog as the explicit fallback; ships DARK (default off, JS unchanged); test/startVault.test.ts 3/3 + selectBackend 3/3; typecheck clean. NOT done: packaging mm-vault.exe into extraResources (vault/mm-vault.exe; release-auto must run build:vault first) and the in-unlock-prompt UI choice (dialog is a startup message box for now).
cp3-b-2b-i DONE (2026-11-14 Claude): package.json win extraResources ships native/vault/build/Release/mm-vault.exe -> resources/vault/mm-vault.exe (matches vaultExePath); scripts/dist.mjs runs build-vault.mjs (non-fatal warn, like the audio service); linuxPackaging test updated; full npm test 5028 tests/5020 pass/0 fail/8 skipped; typecheck clean. NOTE: release-auto.ps1 is runner-owned and not edited; it calls dist.mjs path or must run build:vault itself (manager: verify).
cp3-b-2b-ii-a DONE (2026-11-14 Claude): CryptoBackend.sealChunks/openChunks (JS loops; vault pipelined over the pipe); chunked.ts ChunkCipher.sealMany/openMany used by encryptChunked/decryptChunked and EncryptedReader.read multi-chunk ranges (batch 16); test/vaultBackend.test.ts 3/3 incl. 45-chunk file vault<->raw-JS both ways + late-batch tamper; full npm test 5030 tests/5022 pass/0 fail/8 skipped; typecheck clean; docs:map regenerated. encryptFrom/ChunkedWriter stay one-chunk (streaming, bounded memory).
cp3-b-2b-ii-b-1 DONE (2026-11-14 Claude): test/mmencKat.test.ts + test/fixtures/mmenc-kat.json: 5 committed MMENC2/MMENC1 files (empty, 1 byte, multi-chunk short tail, exact chunks, mmenc1) opened by raw-key JS, JsCryptoBackend and the vault backend; flipped bit refused; full npm test 5033 tests/5025 pass/0 fail/8 skipped; typecheck clean.
cp3-b-2b-ii-b-2a DONE (2026-11-14 Claude): mm-vault OP_KDF (11): own Argon2id (RFC 9106 v1.3, K=context) and scrypt (RFC 7914) implementations, params bounded like kdf.ts, derived key is adopted into the slab and only a handle returns; VaultClient.argon2id/scrypt (sync, blocks while it runs); test/vaultKdf.test.ts 3/3 proves byte equality via AES-GCM seal under the handle vs hash-wasm (m 32..65536, p 1..4, context, 200-byte pw) and node scrypt (N 16..2^15, r 8, p up to 4) + refusals; no third-party code so no new licence (DEPENDENCIES.md row); full npm test 5036 tests/5028 pass/0 fail/8 skipped; typecheck clean; docs:map regenerated.
cp3-b-2b-ii-b-2b DONE (2026-11-14 Claude): mm-vault OP_WRAP (12, mode 0 unwrap / 1 wrap; AES-256-GCM with caller AAD under a KEK handle; unwrapped key adopted as a handle, wrapped key never leaves the vault in clear); VaultClient.unwrapKey/wrapKey; test/vaultWrap.test.ts 2/2: vault opens records written by keyring.wrapDomainKey (scrypt N=2^15 and Argon2id 64 MiB) with the aadOf format, wrong secret/AAD refused (auth), vault-wrapped output opened by unwrapDomainKey, bad handle/length refused; full npm test 5038 tests/5030 pass/0 fail/8 skipped; typecheck clean; docs:map regenerated.
cp3-b-2b-ii-b-2c-i DONE (2026-11-14 Claude): CryptoBackend.unwrapLease (KDF + AES-GCM unwrap in one step -> lease handle epoch 0, null on wrong secret/AAD/short record, rejects unsupported cost) and wrapWith (seal a handle's key under a password KEK) in JsCryptoBackend, VaultCryptoBackend (KEK and key never in this process) and the facade; test/cryptoBackendWrap.test.ts 2/2 (JS + vault) vs keyring.wrapDomainKey/unwrapDomainKey for scrypt 2^15 and Argon2id, no handle left after failed unlocks, 2^22 scrypt refused; typecheck clean; full npm test 5040 tests/5032 pass/0 fail/8 skipped; docs:map regenerated. keyring itself is NOT yet rewired.
cp3-b-2b-ii-b-2c-ii DONE (2026-11-14 Claude): keyring.ts unlock/verify/changePassword/recover/create/setRecovery/lock use unwrapLease/wrapWith when the vault backend is selected (Held.handle = lease handle, key null, fingerprint compare via derive 'mm-keyring-same-v1'; handleFor returns that handle; JS path unchanged); test/keyringVault.test.ts 1/1; keyring/projectFile/suspendWipe/cryptoBackend/rawKeyBan 36/36; typecheck clean. Argon2 still blocks main ~0.2 s in the vault (worker not done).
cp3-b-2c-iii DONE (2026-11-14 Claude): verified already satisfied by cp3-b-2a wiring (index.ts whenReady -> startVaultIfEnabled -> selectCryptoBackend installs VaultCryptoBackend after launch; JS fallback only via explicit user dialog, logged, else app exits). startVault+selectBackend+keyringVault tests 7/7 pass. Residual: the app-domain key still comes from getDataKey as a raw Buffer in main (security.ts), adopted to a handle on use; vault stays dark (MM_KEY_VAULT=1).
cp4 DONE (2026-11-14 Claude): mm-vault `lockdownProcessAccess` sets a protected process DACL (user only: SYNCHRONIZE|QUERY_LIMITED|TERMINATE, no WRITE_DAC), exit 11 fail closed; test proves VM_READ/WRITE/OPERATION, DUP_HANDLE, CREATE_THREAD, SET_INFORMATION denied and the launcher still works; residual risk in NO-PLAINTEXT-ON-DISK.md section 7; vaultClient 6/6 (+1 bench skipped); full npm test 5042 tests/5034 pass/0 fail/8 skipped; typecheck clean; docs:map regenerated.
Scoping note (2026-11-14 Claude, no code changed this session): both remaining items need a short written design before code. (a) app-key-from-vault: security.ts holds `dataKey` Buffer at ~30 sites (completeUnlock l.664, unlockViaLegacyPrimary l.758, sealEscrow/openEscrow l.519-555, wrapKey/unwrapKey at l.574/749/774/866/1196, withKeyCopy for encryptAll/decryptAll hooks l.980/1253); needs unwrapLease/wrapWith-style variants for escrow + security wraps and hooks taking a handle; use senior-engineer once for that design. (b) Argon2 worker: VaultClient (src/main/vaultClient.ts) is synchronous (openSync/readSync/writeSync on the pipe), so any KDF blocks main; fix = second authenticated connection used from a worker_thread (check mm-vault accepts >1 client + DACL/client check per connection) or an async pipe client; keep the sync path for small ops.
Next action: write the (a) app-key-from-vault design (senior-engineer once), then implement it; debugger polling + dump exclusion are later checkpoints. (b) Argon2 worker is done. Manager: delete test/vaultPing.scratch.test.ts (placeholder left because agents cannot delete).
Failing: test/vaultClient.test.ts throughput budget under full-suite load only (perf, flaky entry added); solo pass
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Id: SEC-key-vault-process-cp2f
Release: 1.6.12 (manager 2026-11-14: moved from 1.6.11; design approved in planning/approvals/SEC-key-vault-process-cp1-APPROVED.md)
Lane: A
Overlap-ok: yes
Size: large
Depends: 3600s3a, 3600s3d
Owns: new native/vault/, src/main/vaultClient.ts, keyring.ts, chunked.ts, kdf.ts, tests, docs
Must-not-touch: MMENC2 format, wrap formats, stable data
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 7
Gate: NEW PROCESS KIND. First step is a written senior-engineer review of the design; manager approves before code (CURRENT-RULES platform gates).

Goal: `mm-vault.exe`, minimal process (no plugins/FFmpeg/web/UI) holding DEKs and doing MMENC2/AES-GCM/KDF; JS holds opaque handles.

Checkpoints
1. Written design review (senior-engineer, sonnet) recorded in planning/reports. Done when: verdict and blockers listed.
2. Skeleton: authenticated named pipe (user SID DACL, client check), handle API, throughput benchmark vs JS (budget: not slower than 300 MB/s chunk open).
3. Move unwrap/wrap/KDF and chunk open/seal behind it with the existing tests green; fallback never silently weakens.
4. Process DACL (no VM_READ/WRITE/DUP_HANDLE for ordinary callers); documented residual risk.







## Manager 2026-11-14 05:55
Not waiting: cp2a part 1 landed (CryptoBackend + handleFor, test/cryptoBackend.test.ts). Continue cp2a: migrate the 45 keyFor call sites module by module, app key as handle, lint-ban keyFor; then cp2b vault skeleton. Report Result: partial (not waiting) while work remains. Model: opus.







## Manager 2026-11-14 11:05
Your 2b-3b-i commit broke test/recordingLock.test.ts (fix queued as 3600zz2a2). From now on run the FULL npm test before every checkpoint commit (not just typecheck); a red full suite blocks releases. Keep reporting Result: partial while work remains.







## Manager 2026-11-14 13:36
URGENT: test/vaultClient.test.ts "vault chunk-open throughput ... budget 300 MB/s" is a benchmark inside npm test; under normal load it measured 172-249 MB/s and now blocks every lane-B merge (logs/lanea-validated-merge-20261114-132335.log). Fix in your NEXT commit: move the throughput check out of npm test into an opt-in benchmark (e.g. npm run bench:vault, gated by MM_VAULT_BENCH=1), keep a correctness test in npm test, and record the real throughput in the report. The 300 MB/s gate is evaluated by the benchmark (design: below it, move the data path to shared memory). Run the full npm test before committing.

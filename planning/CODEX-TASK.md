## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (cp2a part 2b-3b-ii-b: app-key callers -> getDataKeyHandle)
Done: checkpoint 1; cp2a part 1 (src/main/vault/cryptoBackend.ts, Keyring.handleFor, revoke on lock, test/cryptoBackend.test.ts); cp2a part 2a (chunked.ts encryptChunked/decryptChunked/encryptFile/reencryptFile/ChunkedWriter/EncryptedReader/decryptFile take a handle or raw key; keyFor callbacks may return a handle; interop test); cp2a part 2b-1 (all src/main/library/* keyFor sites -> handleFor; journal, copy, store, sealedOutput types take DomainKey; CryptoBackend.derive for the vector sub-key; typecheck clean; library/vectors/protect/streams tests 60/60)
Also done: cp2a part 2b-2 (proxies, jobs, projects+projectFile, audioPeaks, audioSources, embedder, index.ts -> handleFor; 64 tests pass).
Also done: cp2a part 2b-3a (protectedAudioKey returns a handle; audioProtectionCopy, recordingProtectionCopy, derivedAudio.encryptedDest, audioRender.encryptedSink take DomainKey; CryptoBackend.sealDirect/openDirect; crypto.ts encryptBuffer/decryptBuffer accept a handle (BufferKey); typecheck clean; 34 audio-protection tests + cryptoBackend 6/6 pass).
Also done: cp2a part 2b-3b-i (CryptoBackend.lease/leaseCopy/release: a lease survives revoke until released; recordingStore TakeWriter.pinKey now holds a lease, wiped on finish/abandon; Protection.key/domainKey return BufferKey; midiRecordingStore uses handles with sameAuthority; audioIpc project domain -> handleFor; typecheck clean; cryptoBackend + audioRecording + recordingStore + midiRecordingStore tests 36/36).
Also done: cp2a part 2b-3b-ii-b (storage, projectPreviews, workspaceWindows (epoch token), settings, updates, pluginScanIpc/trackPreset CacheCrypto, chat fileIo, audioIpc, index.ts -> getDataKeyHandle; crypto.subKey accepts a handle via backend.derive, parity test; full npm test 4973 pass/0 fail/7 skipped; only security.ts + keyring.setAppKeySource still use the raw key).
Also done: cp2a part 2b-3b-ii-a (projectCoverKey returns a KeyHandle; security.getDataKeyHandle() adopts the data key under the app domain, revoked in forgetKey; audioIpc recording protection uses it; full npm test 4972 pass/0 fail/7 skipped).
Next action: lint-ban keyFor and raw getDataKey outside keyring/security/JS backend (add a boundary lint or test), then cp2b: vault skeleton + pipe + benchmark (native/vault/).
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Id: SEC-key-vault-process-cp2d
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


## Runner 2026-11-14T05:24:12: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.



## Runner 2026-11-14T05:35:02: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-14 05:55
Not waiting: cp2a part 1 landed (CryptoBackend + handleFor, test/cryptoBackend.test.ts). Continue cp2a: migrate the 45 keyFor call sites module by module, app key as handle, lint-ban keyFor; then cp2b vault skeleton. Report Result: partial (not waiting) while work remains. Model: opus.


## Runner 2026-11-14T09:50:33: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.



## Runner 2026-11-14T10:36:02: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-14 11:05
Your 2b-3b-i commit broke test/recordingLock.test.ts (fix queued as 3600zz2a2). From now on run the FULL npm test before every checkpoint commit (not just typecheck); a red full suite blocks releases. Keep reporting Result: partial while work remains.

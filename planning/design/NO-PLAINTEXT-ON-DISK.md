# Never plaintext on disk + key-in-memory hardening (design)
Task: ARCH-no-plaintext-on-disk-ffmpeg-crypto-io. Agent: Claude. Status: design + measured spike (HTTP and pipe variants). Product code untouched.
Spike: `planning/spikes/crypto-io/crypto-io.spike.test.ts` (run: `node --import ./test/ts-hooks.mjs --test --test-force-exit planning/spikes/crypto-io/crypto-io.spike.test.ts`). It uses the real `src/main/chunked.ts` (EncryptedReader, ChunkedWriter) and `vendor/ffmpeg/ffmpeg.exe`, in `%TEMP%\mm-crypto-io-spike`.

## 1. Answer to "can we fix SECURITY.md limits 2 and 3?"
- Limit 2 (temporary decrypted copies): **yes, fixable** for FFmpeg input and output. Recommended: the main process (later the vault process) serves decrypted bytes to FFmpeg over a loopback Range endpoint with a one-time token, then (stage 2) a `mmenc:` FFmpeg protocol fed by an inherited handle. No plaintext file for protected media exists at any point.
- Limit 3 (deletion is not secure erasure): **cannot be fixed by deleting harder**; no application can guarantee overwrite on SSDs (wear levelling, TRIM, journals, volume shadow copies). The honest fix is "never write plaintext" plus crypto-erase (ephemeral keys held only in memory) for every derived file that must exist. The remaining case, the user's own ORIGINAL files outside Mirage, stays a normal delete (see 6).
- Residual after the work: memory (RAM, pagefile, hiberfil, dumps) while unlocked. Items 7-12 shrink that; BitLocker covers the rest and is shown read-only.

## 2. Measurements (this PC, vendored FFmpeg, synthetic H.264/AAC, moov-at-end MP4 = worst case for non-seekable input)
Clips: 1080p30 30 s 12 Mbit (46 MB), 4K30 20 s 45 Mbit (117 MB). Full decode to `-f null`. Times are wall-clock ms, one run each (indicative only, loaded dev PC).

| Variant | 1080p | 4K | Notes |
|---|---|---|---|
| A. Today: decrypt whole file to temp, then FFmpeg | 1524 (305 decrypt + 1219) | 3456 (520 + 2936) | writes the whole plaintext to disk first; other runs 1060/1133 and 3456 |
| B. Loopback HTTP Range, decrypt on the fly (moov-at-end) | 1192 / 965 / 999 | 3757 | 3 requests; 48 MB / 119 MB decrypted; same speed as today within noise, no plaintext file |
| B. same, faststart MP4 | 1029 | 3333 | 1 request |
| B. seek to t = end-3 s (`-ss`), moov-at-end | 194 ms, 12 MB decrypted | 661 ms, 25 MB | only the needed chunks are decrypted (today's path decrypts 100%) |
| C. Pipe `-i pipe:0`, moov-at-end MP4 | **fails** ("partial file", exit 0xBE...) | **fails** | non-seekable: MP4/MOV with moov at the end cannot work |
| C. Pipe, faststart MP4 | 1083 | 3490 | works but no seeking: trims/scrubs read from byte 0 |
| OUT: FFmpeg fragmented MP4 to `pipe:1` into `ChunkedWriter` | 176 (12.7 MB) | 555 (51 MB) | output never exists as a plain file; read-back through B decodes cleanly (exit 0) |

Conclusions:
1. B costs nothing measurable and is strictly better for seeking (3-10x less decryption for a late seek). The decrypt rate (about 400-500 MB/s per chunk loop in JS) is not the bottleneck; FFmpeg decode is.
2. C is only a fallback for linear, non-seekable inputs (audio extraction of faststart/MKV/TS, thumbnails of the first frame). It breaks on moov-at-end MP4/MOV (very common for phone and camera files), so it cannot be the general path.
3. Wrong token: FFmpeg gets 404 and exits non-zero (3419392776 = 0xCBFE... HTTP 404 mapping). Good.
4. **Two lock findings (must be designed in):**
   - Wiping the area key does NOT stop an already-open `EncryptedReader`: it holds a derived per-file key. In the spike a mid-job key wipe still served 46 MB / 117 MB (the whole file). A lock must close every open reader/stream (registry), not just wipe the domain key.
   - Closing the reader mid-job makes the server drop the connection, but **FFmpeg exits 0** after a truncated read (HTTP EOF looks like end of file; 7 MB / 9 MB served). The job runner must therefore treat "stream revoked" as a failed job itself (flag set by the registry, checked after FFmpeg exits) and delete the output; it must not trust FFmpeg's exit code. Use `Content-Length` plus an explicit reset (destroy socket) and `-xerror` where possible.
5. Not measured here: (a) the custom `mmenc:` protocol (needs a rebuild of the self-built FFmpeg, which this lane may not do); expected to be at least as fast as B (no HTTP framing, no loopback socket) and to remove the only network surface. It is stage 2.

## 3. Chosen design
### 3.1 Input
Stage 1 (build first): `ProtectedStreamServer` in the main process, bound to 127.0.0.1 on an ephemeral port, per-input random 192-bit token in the URL path, HEAD/GET/Range, `Accept-Ranges: bytes`. FFmpeg gets `-i http://127.0.0.1:<port>/<token>` with `-protocol_whitelist http,tcp,file,pipe,crypto` (default-deny others) and `-seekable 1`. Tokens are single-job (revoked when the job ends), bound to the requesting FFmpeg's connection count, and expire on lock. Residual: any local process that learns the token during the job can read that one stream (same-account malware can read RAM anyway; documented). Token travels on the command line (visible to same-user process listing); acceptable for stage 1 because the token is useless after the job, and removed in stage 2.
Stage 2: `mmenc:` protocol added to our self-built FFmpeg (`libavformat/mmencproto.c`, LGPL-2.1+ like the rest of libavformat; no GPL code, so the public-safe LGPL profile of 3600os2 is unaffected). It reads MMENC2 chunks and decrypts in-process. The per-file key reaches FFmpeg through an inherited anonymous pipe handle (`-i mmenc:fd=<n>`), never the command line, env or disk. We already ship corresponding source with every release; the patch is added to the source archive and `docs/CODEC-LICENSING.md`/notices ("local patches" list). Because FFmpeg then holds a file key in its own memory, the FFmpeg wrapper process must be treated as part of the trusted set for that job, with a job-lifetime key.
Fallback when neither works (an inherently seek-heavy filter, e.g. a library that insists on a path): memory-backed decrypt to a per-session encrypted scratch (see 3.3). Strict mode semantics stay: it refuses anything that would need a plaintext copy, which after this work is only the cases that remain on the fallback list.
Not usable: named pipes alone (C above).

### 3.2 Output
- Export into a protected destination: FFmpeg writes a seek-free container to `pipe:1`, main encrypts through `ChunkedWriter` (measured above). Seek-free choices: MKV, MPEG-TS, fragmented MP4 (`frag_keyframe+empty_moov+default_base_moof`), WAV/FLAC/MP3/audio. Plain MP4 faststart needs a second pass (moov moved to the front): done as an FFmpeg `-c copy` pass reading the encrypted fragmented file over stage 1 and writing the final encrypted file through a second pipe, so still no plaintext. Muxers needing seekable output (classic MP4, MOV) use fragmented output or the two-pass route; if a user insists on classic MP4 into a protected folder, an **encrypted scratch with an ephemeral key** is used (3.3), never a plain temp file.
- Output saved as a normal file (outside a protected folder) is an ordinary file by the user's choice; unchanged (SECURITY.md limit 4).
- Intermediates (clips, scene composites, panel streams, text images in `privateJobDir`): these are FFmpeg-written files made from protected content. Same rule: pipe where the next stage can consume a stream; otherwise ephemeral-key scratch.

### 3.3 Ephemeral encrypted scratch (the generic answer for everything else)
One per-session random 256-bit key held only in memory (later: vault) encrypts every derived file that must exist on disk, using the existing MMENC2 writer; the key is destroyed on lock/quit, so the data is unreadable immediately (crypto-erase, which also covers SSD "deletion"). Files are still deleted normally as hygiene. Table:

| Item | Today | Target |
|---|---|---|
| Staged decrypted copy for FFmpeg (`access.ts` `stage`) | plaintext in `workRoot()/staging/<area>` | gone: 3.1 stream; fallback = scratch |
| `stagingTemp`, `outputStaging`, `privateJobDir` | plaintext, restricted by icacls | pipes or scratch (3.2) |
| Thumbnails, preview copies, waveform outlines | already encrypted with the area key in `<Library>/cache/<area>/`, but the plaintext is first made in staging | produce through pipe/memory; stored encrypted as now |
| Proxies (`proxies.ts`) | same as above | same |
| Chromium/Electron cache for protected media (`mmlib:` protocol responses) | not verified; responses should set `Cache-Control: no-store`; verify | add `no-store`, test that the Chromium cache folder holds no protected bytes |
| Photos for sharp | memory only (`protectedBuffer`) | unchanged |
| Crash dumps / WER | `crashReporter` local only; contents not verified | section 7 |
| Pagefile / hiberfil | not controlled | BitLocker status + guidance; hibernate wipe (section 5) |
| Animated WebP conversion next to staged copy | plaintext | scratch |
| Browser downloads into protected folder | see SECURITY.md Browser section | out of scope here |

### 3.4 Lock and cancel semantics
A `ProtectedStreamRegistry` owns every stream, scratch file and key lease. `lock(domain)` (sync part first): (1) mark the domain closing, (2) revoke all tokens and close all `EncryptedReader`s of the domain, (3) kill FFmpeg children that hold streams of it, (4) fail those jobs (flag, do not trust exit code; finding 4 above), (5) destroy scratch keys, (6) only then wipe the domain key. Job cancel does steps 2-5 for that job. A new test fails the build if a closing domain still serves a byte.

## 4. Secrets as bytes (owner item 6)
Audit of where secrets are strings today (counts of `pin|password|secret|recoveryKey: string` fields, from grep): `src/preload/index.ts` (18), `src/main/index.ts` (13), `security.ts` (10), `keyring.ts` (8: e.g. `wrapDomainKey(secret: string…)`, `secretBytes(s)`), `shared/passwords.ts` (8), `projects.ts` (7), `profileRegistry.ts` (5), `kdf.ts` (4; `deriveArgon2(secret.toString('utf8'), …)` goes back to a string for hash-wasm), `library/protect.ts` (4), `browser.ts` (3), `crypto.ts` (3), renderer `LockScreen.tsx`, `SecretPad.tsx`, `ProjectProtection.tsx`, `ProtectionDialogs.tsx`, `SecurityDialog.tsx`, `SecurityReauthGate.tsx`. Plus: IPC payloads (structured clone of strings), renderer React state for password inputs, the log redaction path (verified fixed vocabulary only).
Plan: (a) a `SecretBytes` type in `src/shared` (Uint8Array, NFKC + UTF-8 done once, `wipe()`); (b) renderer reads the input field value once into bytes, clears the field and state at once (JS strings cannot be wiped, so the unavoidable string copy from the DOM is shortened, not eliminated: documented); keypad PIN entry builds bytes directly with no string; (c) IPC transfers `Uint8Array` (structured clone copies; both sides `.fill(0)` after KDF/unwrap; main wipes the received copy); (d) hash-wasm accepts `Uint8Array`, removing the `toString` round trip; (e) a lint/test forbids new `secret: string` in the audited modules. Honest limit: V8 may keep copies of any string that ever held a secret; this only reduces how many exist.

## 5. Hibernation and suspend (owner item 8)
Today `index.ts:3650` `powerMonitor.on('suspend')` calls `lock('sleep-lock')` and `lockForSleep()` (async, hook chain `setLockHooks`: `closeViews`, `cancelRenders`, `stopAudioService`, …). `suspend` fires immediately before sleep but Windows only gives a short window and may write hiberfil.sys right after; the async chain can lose the race. Plan: on `suspend`/`lock-screen` first do a **synchronous key wipe** (keyring `zeroAll()`, registry revoke, kill FFmpeg children) and only then the slower orderly lock; verify with a harness that triggers suspend (`powerMonitor` emit in test; real hibernate `shutdown /h` only as an owner-attended opt-in `MM_REAL_HIBERNATE_TESTS=1`, then scan hiberfil is not possible without admin, so the test checks wipe timing and that no key remains in a process dump taken immediately after the `suspend` event). VirtualLock does not stop hiberfil writes: stated in SECURITY.md. Settings → Security shows BitLocker/device-encryption status read-only (`manage-bde -status` needs admin; use WMI `Win32_EncryptableVolume` or `Get-BitLockerVolume` where allowed, else "unknown") and a note that it protects pagefile and hiberfil; a link to the Windows page for turning hibernation off; the app never changes system settings.

## 6. Original files (owner item 4)
Optional "Import and remove the original": after the encrypted copy is verified byte for byte (existing SHA-256 verification as in the audio migration), the original is moved to the Recycle Bin or deleted (user's choice), with the warning "this is a normal delete: it may remain recoverable, especially on SSDs. Turn on BitLocker/device encryption for protection of free space". Never on by default. Never covers the Library's other copies.

## 7. Native key vault, own process, anti-dump (owner items 7, 10-16)
**Process.** `mm-vault.exe`, C++ (CNG/BCrypt for AES-GCM, HKDF, and Argon2id from a vetted implementation, libsodium ISC or reference Argon2 CC0/Apache), no plugins, FFmpeg, web content, UI or network. It is a new process kind: **needs senior-engineer design review before build** and the manager's gate approval (new process = approval per CURRENT-RULES). JS holds opaque handles (u64 ids) only. All MMENC2 chunk open/seal, wrap/unwrap and KDF go through it over an authenticated named pipe (DACL: current user SID only, client PID check, per-launch random pipe name). The same service feeds the stage-2 `mmenc:` path and ChunkedWriter. Throughput budget: batch whole 64 KiB chunks per call; the existing JS loop does about 400 MB/s so the pipe must not be the bottleneck; measure in task 3.
**Memory.** Keys in `VirtualAlloc` + `VirtualLock` pages (`SecureZeroMemory` on lock/quit), master key wrapped by a short-lived random session key; unwrapped per operation then wiped; optional split across two separate locked pages (XOR shares). Honest: a debugger/administrator on an unlocked session can still read it while a chunk operation runs.
**Anti-dump.** Process DACL: remove `PROCESS_VM_READ`, `VM_WRITE`, `VM_OPERATION`, `DUP_HANDLE`, `CREATE_THREAD` for ordinary callers (grant only `SYNCHRONIZE`/query to the main process); same-user malware with `WRITE_DAC` and administrators can still reopen it (documented). Optionally a protected-process-light style hardening is NOT available without a Microsoft-signed binary (not planned). Debugger detection (`IsDebuggerPresent`, `CheckRemoteDebuggerPresent`, `NtQueryInformationProcess` debug port, polled and on a timer) triggers immediate wipe + lock; stated as a speed bump, not a guarantee.
**Implemented (cp4, main.cpp `lockdownProcessAccess`, test `vault process DACL` in test/vaultClient.test.ts).** At startup, before any key exists, the vault replaces its own process DACL with one ACE for the current user: `SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE` (0x00101001), protected, no `WRITE_DAC`, so it cannot be reopened for wider access; failure exits with code 11 (fail closed). Verified: OpenProcess with VM_READ, VM_WRITE, VM_OPERATION, DUP_HANDLE, CREATE_THREAD, SET_INFORMATION is denied for a same-user caller; query, terminate and synchronize work. The launcher's existing CreateProcess handle is unaffected. Residual risk: administrators / `SeDebugPrivilege` holders, kernel drivers and a debugger attached before the DACL is set (not possible here: set before stdin secret and slab use) can still bypass a DACL; `TERMINATE` is kept so a same-user process can kill the vault (denial of service only; keys are wiped on exit). Debugger polling and dump exclusion (below) are separate checkpoints.
**Crash dumps.** Vault installs its own unhandled-exception filter: wipe key region first, then `MiniDumpWriteDump` with a callback excluding the key pages (never full memory), or no dump at all for the vault. `WerAddExcludedApplication` for our executables (per-user registry, reversible) and keep Electron crashpad local-only with small dumps and upload off (already `uploadToServer:false`; verify dump type). Test (build fails if a known test key appears): crash each process (vault, audio service, plugin host, FFmpeg wrapper, main, renderer) while unlocked, scan all dumps for the test key bytes (planted via a test-only vault build flag).
**Deferred (needs owner code signing and an enclave-capable setup):** VBS enclave for the vault on supported Windows 11: record in `planning/roadmap/DEFERRED-FEATURES.md`; do not build.
**Threat model text for SECURITY.md:** protects data at rest, a lost or stolen PC, other Windows users, and the locked state. It cannot protect an unlocked session on an already-compromised PC (same-account malware, debugger or administrator).

## 8. Risks
- New process kind and a `mmenc:` FFmpeg patch are architecture/security gate items: written design review by senior-engineer before tasks 3 and 5 start (not done in this task; it is a design deliverable).
- Loopback server: local port + token; mitigated by 127.0.0.1 only, per-input token, whitelist, revocation on lock.
- FFmpeg exit 0 after truncation (finding 4) must be handled by the runner, or exports could be silently short.
- Third-party code paths that insist on file paths (sharp, some Windows codecs, OpenFX/plugins) stay on scratch until they have a stream route.
- Vault process adds latency; budget and measure.

## 9. Build tasks (planning/queue, prefix 3600s3)
1. 3600s3a — `ProtectedStreamRegistry` + loopback stream server (Stage 1 input) wired into `protectedPaths.local`; keep temp-copy as fallback behind a flag; leak test. Size large, Sonnet+review.
2. 3600s3b — encrypted output pipe for protected destinations (fragmented MP4/MKV/TS/audio, two-pass faststart) + runner treats revoked/truncated as failure. Size medium.
3. 3600s3c — ephemeral-key encrypted scratch (session key), replace `stagingTemp`/`outputStaging`/`privateJobDir` plaintext; Chromium `no-store`. Size large.
4. 3600s3d — secrets as bytes (`SecretBytes`, IPC, wipe, lint). Size medium.
5. 3600s3e — suspend/hibernate: synchronous wipe first, BitLocker status in Settings → Security, harness. Size medium.
6. 3600s3f — vault design review (senior-engineer) + vault process skeleton (pipe, DACL, handles) + MMENC2/KDF in vault. Size large, Opus, Depends 3600s3a, 3600s3d. Gate: new process.
7. 3600s3g — vault hardening: locked pages, session-key wrap, debugger detection, crash handler, WER exclusion, dump-scan test. Size large, Depends 3600s3f.
8. 3600s3h — `mmenc:` FFmpeg protocol patch (self-built FFmpeg, source archive, notices) fed by the vault. Size large, Depends 3600s3f, FFmpeg build env.
9. 3600s3i — "Import and remove the original" + SECURITY.md Limitations rewrite. Size small, Depends 3600s3a, 3600s3c.
Acceptance for 1, 3 and 8: a test that fails if any decrypted byte of a protected file (known marker content) appears under `%TEMP%` or the app data folder during preview, export, conversion and split (scan files by marker).

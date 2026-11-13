# Task
Status: done
Model: opus
Id: ARCH-no-plaintext-on-disk-ffmpeg-crypto-io
Release: 1.6.11 (owner request 2026-11-11 17:27)
Lane: A
Size: large
Depends: none
Owns: planning/design/NO-PLAINTEXT-ON-DISK.md (new), docs/SECURITY.md (the "Where unencrypted copies can exist" section only, after the build), planning/reports, follow-up task files in planning/queue
Must-not-touch: product code in this task (design + spike only); MMENC2 format; key handling rules

# Owner request
docs/SECURITY.md limits 2 and 3: "while exporting from protected media, FFmpeg needs temporary decrypted copies (private temp folder, deleted afterwards)" and "deleting is not secure erasure, especially on SSDs". "Can we fix this?"

# Goal: design (with a measured spike) so protected media is never written to disk in plaintext
1. FFmpeg input without temp copies. Compare and spike (throwaway code under planning/spikes/crypto-io/, not product):
   a. A custom FFmpeg protocol in our self-built FFmpeg (e.g. `mmenc:`) that reads MMENC2 chunks and decrypts in-process; the per-file key reaches FFmpeg through an inherited pipe/handle, never the command line, env or disk. We ship the source (LGPL) already â€” confirm the licensing impact (our added file is LGPL-compatible, source archive updated).
   b. A loopback-only (127.0.0.1) range-capable stream served by the main process with a one-time random token per job (decrypt on the fly; seeking via HTTP Range for MP4/MOV with moov at the end).
   c. Named pipes (works only for non-seekable reads â€” list which inputs/containers fail).
   Measure throughput vs today's temp-copy path on a 4K and a 1080p clip, seeking behaviour (timeline scrub/preview, proxies, waveform/peaks, thumbnails), multi-input exports, and failure/cleanup when a job is cancelled or the app is locked mid-job (keys wiped -> stream stops).
2. FFmpeg OUTPUT into protected destinations: encrypt on the fly (pipe/protocol) so an export saved into a protected folder never exists as a plain file first; note which muxers need seekable output (MP4 faststart) and how to handle that (encrypted scratch with an ephemeral key).
3. Everything else that may still touch disk (caches, preview copies, proxies, peaks, thumbnails, crash dumps, Chromium cache for protected media, OS paging): give each an answer â€” encrypted with an ephemeral per-session key held only in memory (crypto-erase on lock/quit: the data becomes unreadable the moment the key is gone, which also solves "SSD deletion" for those files), or kept in memory only.
4. Secure deletion: state honestly that no app can guarantee overwrite on SSDs (wear levelling, TRIM, journals). The fix is "never plaintext on disk + crypto-erase". For the user's own ORIGINAL files (outside Mirage): design an optional "Import and remove the original" with a clear warning that removal is a normal delete, plus a recommendation to enable BitLocker/device encryption (detect and show its status in Settings â†’ Security, read-only).
5. Output: planning/design/NO-PLAINTEXT-ON-DISK.md with the chosen approach, measurements, risks, and a numbered set of build tasks written into planning/queue (Release 1.6.11 or later as sized), each with tests (a test that fails if any decrypted byte of a protected file appears under %TEMP% or the app data folder during preview, export, conversion and split). Report planning/reports/ARCH-no-plaintext-on-disk-ffmpeg-crypto-io.md.

## Owner approved 2026-11-11 17:31 â€” also cover key-in-memory hardening (design + build tasks)
6. Secrets as bytes: PIN / password / recovery-key fields read into Uint8Array (not JS strings), sent over IPC as bytes, wiped (.fill(0)) on both sides right after KDF/unwrap; input fields cleared. Audit every place a secret is a string today (renderer state, IPC payloads, logs) and list them.
7. Native key vault: design a small C++ module (or the existing native service) that holds DEKs/wrapping keys and performs all MMENC2/AES-GCM/KDF work; JS only holds opaque handles. Keys in VirtualLock-ed memory, wiped with SecureZeroMemory on lock/quit; no Node/OpenSSL copies. It must also serve the FFmpeg crypto I/O path from items 1-2. Size it and split into build tasks.
8. Hibernation: VirtualLock does NOT keep pages out of hiberfil.sys. Verify auto-lock-on-suspend wipes keys before Windows writes the hibernation image (powerMonitor suspend timing; add a test/harness for hibernate, not only sleep). Settings â†’ Security: show BitLocker/device-encryption status (read-only) with a note that it protects pagefile and hiberfil; optional guidance link to Windows' own setting to turn hibernation off (never change system settings ourselves).
9. Keep docs/SECURITY.md "Limitations" honest after each build task lands.

## Owner approved 2026-11-11 17:55 â€” vault process, anti-dump and crash-dump safety (add to the design + build tasks)
10. Vault as its own minimal process (no plugins, FFmpeg, web content or UI); all key use goes through it.
11. Harden the vault process DACL: remove PROCESS_VM_READ / PROCESS_VM_WRITE / PROCESS_DUP_HANDLE / debug rights for ordinary callers (document that same-user malware with WRITE_DAC or an admin can still get in).
12. Shortest key lifetime: master key wrapped by a short-lived session key; unwrap per operation then wipe; optional key splitting across separate locked pages so a partial dump/pattern scan finds nothing usable.
13. Debugger detection in the vault (attached debugger / remote debugger) -> immediate lock + wipe.
14. Crash dumps: own handler; wipe vault key memory FIRST, then write a minidump that explicitly excludes the dedicated key region (MiniDumpWriteDump callback), never full memory; exclude our processes from Windows Error Reporting / LocalDumps (WerAddExcludedApplication) and keep Electron crashpad small + upload off. Test: crash each process (vault, audio service, plugin host, FFmpeg wrapper, main, renderer) while unlocked and scan every dump for the known test key â€” build fails if found.
15. Future option (needs owner code signing): VBS enclave for the vault on supported Windows 11 â€” record as a deferred follow-up, do not build now.
16. docs/SECURITY.md: state the threat model plainly (protects data at rest, lost/stolen PC, other Windows users, while locked; cannot protect an unlocked session on an already-compromised PC).

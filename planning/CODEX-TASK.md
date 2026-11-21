## STATE (updated 2026-11-21 by Claude)
Last commit: 8d40a0826 SEC-vault-session-key-wrap cp1 (Claude); closing commit follows
Done: cp1 (design review, approved 2026-11-14), cp2a/2b, cp3-a/3-b, cp4 (process DACL, 12d3581d2), cp5a KDF worker, wiring cp4 (d0cffd808), WER exclusion/crash handler; stale re-promotion
Next action: none; task closed. Real main/audio-service crash scan is queued as 3710a.
Failing: none (vaultClient/vaultBackend/generateLease/vaultKdfWorker/startVault: 20 tests, 19 pass, 0 fail, 1 opt-in bench skip, on HEAD)
Files in progress (uncommitted): none from this task

# Task
Status: done
Model: opus
Id: SEC-key-vault-process
Release: 1.6.11
Lane: A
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

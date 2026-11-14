# Task
Status: queued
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

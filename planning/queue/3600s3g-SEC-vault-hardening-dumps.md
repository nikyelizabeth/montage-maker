# Task
Status: queued
Model: opus
Id: SEC-vault-hardening-dumps
Release: 1.6.11
Lane: A
Size: large
Depends: 3600s3f
Owns: native/vault/, src/main/crashSetup.ts, audio service/plugin host crash hooks (key-region exclusion only), tests, docs/SECURITY.md
Must-not-touch: MMENC2 format
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 7

Goal: shortest key lifetime and safe crash dumps.

Checkpoints
1. VirtualLock pages, SecureZeroMemory on lock/quit, master key wrapped by session key, unwrap per operation, optional two-page split. Done when: unit test and a memory scan of the vault finds the test key only during an operation.
2. Debugger detection -> wipe + lock. Done when: test attaches/simulates and keys are gone.
3. Own crash handler: wipe first, MiniDumpWriteDump excluding the key region; WerAddExcludedApplication; crashpad small, upload off.
4. Dump-scan test: crash vault, audio service, plugin host, FFmpeg wrapper, main and renderer while unlocked with a planted test key; scan all dumps; build fails if found.
5. SECURITY.md threat-model paragraph. VBS enclave recorded in DEFERRED-FEATURES.md (needs owner code signing), not built.

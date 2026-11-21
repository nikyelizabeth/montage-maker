## STATE (updated 2026-11-21 by Claude)
Last commit: 5be4285f6 SEC-key-vault-process: stale re-promotion closed
Done: cp1 8d40a0826 (VirtualLock + session-key wrap), cp2 1c6d00ce3 (debugger detection), cp3 364378e00/1ce658a47 (crash handler, WER exclusion), cp4 425e266c4/5eead2c41 (dump scans), cp5 425e266c4 (SECURITY.md, VBS deferred)
Next action: none, task closed as stale re-promotion.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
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

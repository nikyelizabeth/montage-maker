## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (SEC vault hardening dumps cp4/cp5)
Done: cp2, cp3 (vault, earlier commits), cp4 vault part, cp5
Next action: queue/3700s3f3 does the other-process dump scans, WerAddExcludedApplication, session-key wrap
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Id: SEC-vault-hardening-dumps
Release: 1.6.12 (manager 2026-11-14: moved from 1.6.11; design approved in planning/approvals/SEC-key-vault-process-cp1-APPROVED.md)
Lane: A
Overlap-ok: yes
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




## Manager 2026-11-14 16:48
SEC-key-vault-process core landed (handles, lease, vault skeleton + pipe, WER dump exclusion). Run after 3700s3f2 key-vault-wiring; check what the vault already covers and do only the remainder.

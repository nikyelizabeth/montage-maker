## STATE (updated 2026-11-13 by Claude)
Last commit: 55b807362 cp1 (cp3 commit follows)
Done: cp1, cp3 (status row, IPC, SECURITY.md, help page, MAP)
Next action: follow-up queue/3600s3ia: all-theme screenshot check and opt-in real-hibernate harness.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-suspend-wipe-bitlocker-status
Release: 1.6.11
Lane: A
Size: medium
Depends: none
Owns: src/main/index.ts (suspend/lock-screen handlers only), src/main/keyring.ts (zeroAll), new src/main/diskEncryptionStatus.ts, Settings > Security UI row, tests, docs/SECURITY.md, help page
Must-not-touch: lock hook order semantics, key formats; never change Windows settings
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 5

Goal: on suspend/lock-screen, keys are wiped synchronously before the slower orderly lock, so they cannot be in a hibernation image; Settings > Security shows BitLocker/device-encryption status read-only.

Checkpoints
1. Synchronous wipe first in the suspend/lock-screen path. Done when: test emits `suspend` and asserts keys are gone in the same tick, then orderly lock still runs.
2. Hibernate harness (opt-in MM_REAL_HIBERNATE_TESTS=1, owner-attended; default run uses emitted event).
3. Status row (encrypted / not encrypted / unknown), note about pagefile and hiberfil, link to Windows setting. Done when: UI test in all themes for the row; read-only.

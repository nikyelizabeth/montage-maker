## STATE (updated 2026-11-13 by Claude)
Last commit: (this commit) SEC-suspend-wipe cp1
Done: cp1 (keyring.zeroAll + src/main/suspendWipe.ts bindSuspendWipe wired in index.ts; test/suspendWipe.test.ts 3/3, keyring 16/16, typecheck ok)
Next action: cp3 status row (src/main/diskEncryptionStatus.ts + IPC + Settings > Security row + docs/SECURITY.md + help), then cp2 opt-in hibernate harness.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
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

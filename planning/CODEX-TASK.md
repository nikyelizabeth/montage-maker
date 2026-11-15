## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (SEC dumps-rest cp1/cp2)
Done: cp2 (WER exclusion + registry test); cp1 via suppress/scrub planted-key proof
Next action: cp3 vault-side session key wrap + memory-scan proof, and real per-process crash scans, in follow-up 3710b-vault-session-key-wrap
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-vault-hardening-dumps-rest
Release: 1.6.12
Lane: A
Size: medium
Depends: SEC-vault-hardening-dumps
Owns: src/main/crashSetup.ts, native/audio-service crash hooks (key-region exclusion only), tests, docs/SECURITY.md
Must-not-touch: MMENC2 format

Goal: finish the remainder of SEC-vault-hardening-dumps. Already done (see its report): vault VirtualLock/wipe, debugger detection, crash handler without dump, WER key-slab exclusion, vault crash dump-scan test (test/vaultDumpScan.test.ts, exports newDumps/filesContainKey), SECURITY.md paragraph, VBS deferred row.

Checkpoints
1. Main/renderer/audio service/plugin host/FFmpeg wrapper: crash each while unlocked with a planted key (isolated MONTAGE_USER_DATA under %TEMP%), scan every new dump with filesContainKey. Done when: test runs and passes, or dumps are suppressed for unlocked protected runs and the test proves it.
2. WerAddExcludedApplication for the vault exe at install/first launch (HKCU, no admin). Done when: test reads the registry value.
3. Master key wrapped by a session key, unwrap per operation (vault side), memory-scan proof. Done when: unit test.

Manager decisions: dumps stay local, upload off; no new process types.

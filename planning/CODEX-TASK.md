## STATE (updated 2026-11-14 by Claude)
Last commit: (this commit) SEC-vault-real-crash-dumps cp1+cp2
Done: cp1 (real main + renderer crash, planted key, scan after restart), cp2 (audio-service --crash-test plants key, scan)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-vault-real-crash-dumps
Release: 1.6.12
Lane: A
Size: medium
Depends: SEC-vault-session-key-wrap
Owns: src/main/crashSetup.ts, src/shared/testHooks.ts, native/audio-service (test crash hook only), tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, vault protocol ops, crash-dump suppression policy

Goal: checkpoint 2 of SEC-vault-session-key-wrap: prove with REAL crashes that no dump holds a planted key.

Checkpoints
1. Launch the app via planning/hw.ps1 check with isolated MONTAGE_USER_DATA under %TEMP%, MM_TEST_HOOKS=1, MM_TEST_CRASH=main (hook exists in src/shared/testHooks.ts), a protected area unlocked, a planted key in memory. After the crash and the next start, scan every new dump with filesContainKey (test/vaultDumpScan.test.ts). Done when: scan finds no key or no dump exists; output quoted.
2. Add a test-only crash hook to the audio service (same gating as testHooks: MM_TEST_HOOKS + isolated MONTAGE_USER_DATA, never in a packaged build), crash it while unlocked, scan again. Done when: same proof for audio-service.

Manager decisions (already made): dumps stay local, upload off; no new process types; slab session wrap is done (vaultSlabWrap 2/2); vault own crash is proven (vaultDumpScan).

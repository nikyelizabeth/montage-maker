# Task
Status: done

## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (SEC-vault-session-key-wrap)
Done: cp1 session-wrapped slab (vaultSlabWrap 2/2, vaultClient 8/8 pass)
Next action: real main/audio-service crash dump scan is queued as planning/queue/3710a-SEC-vault-real-crash-dumps.md
Failing: none
Files in progress (uncommitted): none
Model: sonnet
Id: SEC-vault-session-key-wrap
Release: 1.6.12
Lane: A
Size: medium
Depends: SEC-vault-hardening-dumps-rest
Owns: native/vault, src/main/vaultClient.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format

Goal: remainder of SEC-vault-hardening-dumps-rest.

Checkpoints
1. Vault holds the master key wrapped by a per-session random key and unwraps into a short-lived buffer per operation, wiping it after. Done when: unit/native test shows the unwrapped key is absent from the slab between operations (memory scan of the vault process or its test hook).
2. Real crash of the main process and the audio service (test hook crash, isolated MONTAGE_USER_DATA under %TEMP%) with a planted key while unlocked; scan every new dump with filesContainKey (test/vaultDumpScan.test.ts). Done when: test passes or dumps are proven suppressed.

Manager decisions (already made): dumps stay local, upload off; no new process types; WER exclusion of mm-vault.exe is done (crashSetup.excludeFromWer); suppress/scrub proof is in test/crashDumpKeyProof.test.ts.

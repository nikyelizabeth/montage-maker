# SEC-vault-hardening-dumps
Agent: Claude
Result: partial (follow-up: planning/queue/3700s3f3-SEC-vault-hardening-dumps-rest.md)

Already in earlier commits (checked, not redone): mm-vault VirtualLock'd slab and SecureZeroMemory wipes, debugger detection (wipe + exit 12), crash handler (wipe, no dump, exit 13), WerRegisterExcludedMemory for the slab.

This session: test/vaultDumpScan.test.ts (scanner helpers newDumps/filesContainKey; vault crash with a planted key leaves no new dump containing it), SECURITY.md threat-model paragraph, VBS enclave row in DEFERRED-FEATURES.md.

Tests: `node --import ./test/ts-hooks.mjs --test test/vaultDumpScan.test.ts` -> tests 2, pass 2, fail 0. `npm run typecheck` clean. Full npm test not run (no code change in src).

Not done (in follow-up): dump scans of main/renderer/audio service/plugin host/FFmpeg wrapper, WerAddExcludedApplication, session-key wrapping with a memory scan (the vault's DACL denies VM_READ, so an outside scan needs a vault-side test hook).

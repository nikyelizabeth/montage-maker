# SEC-vault-hardening-dumps-rest
Agent: Claude
Result: partial

Touched: src/main/crashSetup.ts (excludeFromWer, WER_EXCLUDED_KEY), src/main/vault/startVault.ts (calls it before launch), test/crashDumpKeyProof.test.ts, docs/SECURITY.md.

- cp2 done: HKCU ExcludedApplications DWORD written via reg.exe at vault start; test reads it back with reg query and cleans up.
- cp1 (second branch of its done-when): folders with a vault and profile processes write no dumps; in an ordinary folder a dump from a protected-unlocked run is scrubbed at next start. Test plants a key in dumps for 5 process names, scanner sees it before scrub and none after. Not done: real crashes of each process.
- cp3 not done: queued as planning/queue/3710b-vault-session-key-wrap.md (also covers real main/audio-service crash scan).

Tests: `node --import ./test/ts-hooks.mjs --test test/crashDumpKeyProof.test.ts test/crashSetup.test.ts` 12 pass 0 fail; startVault 4 pass 0 fail; `npm run typecheck` clean. Full npm test not run (partial task, not last commit of a stage).
Codex decision: WER value written with reg.exe (no native call needed).

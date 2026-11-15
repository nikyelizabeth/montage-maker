## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (SEC key vault wiring cp4 (Claude))
Done: cp1-cp5 all done (cp1 KAT corpus; cp2/cp3/cp5 under SEC-key-vault-process; cp4 hash check at launch + sidecar packaging + onDeath fail-closed lock + native fallback dialog)
Next action: none; task done (see planning/reports/SEC-key-vault-wiring.md)
Failing: none (full suite: only linuxPackaging, fixed, and mediaOrder 20k timing under 8-way load, passes solo)
Files in progress (uncommitted): none of mine

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude-opus, claude
Id: SEC-key-vault-wiring
Release: 1.6.12
Lane: A
Size: large
Depends: SEC-key-vault-process (cp1-cp4 parts done; see planning/reports/SEC-key-vault-process.md and SEC-key-vault-process-cp2f.md)
Owns: src/main/vault/, src/main/vaultClient.ts, native/vault/, src/main/chunked.ts, src/main/keyring.ts, src/main/security.ts, src/main/index.ts (vault startup/unlock only), src/renderer/** (unlock prompt dialog only), scripts/ (vault exe packaging only), test/, docs/SECURITY.md, docs/DEPENDENCIES.md, planning/reports/
Must-not-touch: MMENC2 header/nonce layout, aadOf wrap format, DomainWrap JSON, KDF params; release scripts

## Goal
Finish the key vault per planning/approvals/SEC-key-vault-process-cp1-APPROVED.md (conditions still apply: Strict vault OFF by default; never lock users out; no re-encryption of existing files).
Remaining (from the cp2f report "Not done"), one commit per checkpoint, FULL npm test before each:
1. MMENC2 KAT corpus: cross-backend seal/open on existing files (JSâ†”vault) + tamper/last-chunk tests.
2. Move wrap/unwrap/KDF into the vault (reference Argon2 CC0/Apache, standalone BSD-2 scrypt; KATs vs hash-wasm / Node scrypt; licences in DEPENDENCIES.md).
3. Pipelined chunk calls in chunked.ts (batch 16-64, 2-4 in flight); record throughput with npm run bench:vault (opt-in).
4. Wire into app startup/unlock: vault exe packaged under the install dir with hash check at launch; visible unlock prompt when the vault is unavailable (choose JS backend explicitly, logged); vault crash while unlocked â†’ fail closed and re-unlock.
5. cp4 process DACL (deny VM_READ/WRITE/OPERATION/CREATE_THREAD/DUP_HANDLE; parent gets SYNCHRONIZE + QUERY_LIMITED_INFORMATION).
Report Result: partial while checkpoints remain.

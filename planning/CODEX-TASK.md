## STATE (updated 2026-11-20 by Claude)
Last commit: (this commit) AI-credentials multi-provider sealed key store
Done: CP1 audit, CP2 multi-provider store + tests, CP3 secrets check; typecheck, cloud/rawKeyBan/safeStorageGuard 19/19, full npm test 6163 (0 fail), build
Next action: none; AI-adapters / AI-provider-ui may use listCloudKeyProviders + removeCloudKey(provider)
Failing: none (docs:map:check stale from other lanes' uncommitted files; MAP not committed)
Files in progress (uncommitted): none of this task

# Task

Status: done
Model: opus
Agents: claude-opus,claude
Id: AI-credentials
Release: 1.6.18
Lane: A
Size: medium
Depends: AI-registry
Owns: src/main/ai/cloud.ts (key save/load/revoke paths only), src/main/keyring.ts (call sites only if required), test/cloud.test.ts, test/rawKeyBan.test.ts (must stay green), planning/reports/AI-credentials.md
Must-not-touch: renderer secret fields beyond wipe-on-blur, project files, native RT, runner/release scripts, unrelated modules
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/cloud.test.ts test/rawKeyBan.test.ts; full npm test + npm run build before last commit
Patent: none known

## Goal
AI-P: extend existing sealed-key L7 (`saveCloudKey` / `cloud.bin`) via OS credential / keyring path only â€” usersâ€™ own API keys; revoke/remove; no bundled keys. Multi-provider keys keyed per profile domain (S1).

## Manager decisions
- Lane A because credentials / keyring (CURRENT-RULES lane B security â†’ blocked).
- Never weaken L7 protected-input refusal (RH-3) until an approved safe path exists.
- rawKeyBan must remain enforced; no plaintext keys in logs, projects, or renderer persistence.

## Checkpoints
1. Audit current `saveCloudKey` / sealed storage vs multi-provider needs; record symbols + missing behaviour. Done when report section exists.
2. Multi-provider key store through existing keyring/secure path; missing keyring / basic_text refuses secrets; lock/profile isolation fixtures. Done when cloud + rawKeyBan tests pass with quoted output.
3. Verify no secrets in project JSON / logs; commit; report `planning/reports/AI-credentials.md`.

## Security
- API keys only through existing keyring/secure-storage; never logged; never in project files.
- No network call in this task. No cloud service purchase.

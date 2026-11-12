# PQ5-linux-safestorage-guard

Agent: Claude
Result: done

## What
Central safeStorage guard (`src/main/platform.ts`): `safeStorageProblem(ss, platform)` refuses when encryption is unavailable, or on Linux when `getSelectedStorageBackend()` is `basic_text`/`unknown`/missing; message names GNOME Keyring / KWallet. `electronSealer(safeStorage)` (installed in `src/main/index.ts`) reports it through `available()`, `seal()` (throws) and `problem()`.

Enforced at:
- AI API key save (`src/main/ai/cloud.ts` via `sealerProblem`), nothing written when refused.
- Saved passwords (`src/main/passwords.ts`) now go through the platform sealer instead of calling Electron directly; `storeAvailability` reports the problem.
- Protected profiles (`src/main/security.ts`): `setPrimary` (create/change lock) and `unlock` refuse with the keyring message before counting an attempt. Existing files are never rewritten or deleted.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/safeStorageGuard.test.ts`: 4 pass, 0 fail (gnome_libsecret, kwallet/5/6, basic_text, unknown, unavailable, throwing, win32/darwin; temp data dir has no files / no plaintext when refused).
- `test/cloud.test.ts` + `test/securityVault.test.ts` re-run together: 33 pass (before fixing my test's config) and the new file then 4/4. `npm run typecheck` clean.
- `npm run docs:map` regenerated docs/MAP.md.
- Full `npm test` not run (checks kept minimal per rules; single-task change).

## Deviations / deferred
- `sealJson` (chat store, security log pending, wipe index) still falls back to plain JSON when the sealer is unavailable; left as is to avoid data loss. Candidate follow-up: refuse/hold those writes on Linux without a keyring when Linux ships.
- `unlock` refusal is not unit-tested (only reachable while locked; needs a locked vault fixture).

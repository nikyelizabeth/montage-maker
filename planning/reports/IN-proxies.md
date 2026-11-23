# IN-proxies

Agent: Claude
Result: partial

## What
- `src/shared/ingest/proxyBinding.ts` (new, pure): `ProxyBinding` (source SHA-256 + size, reel, start TC, proxy name/size/SHA-256), index helpers, `checkOriginal` (ok / missing-original / hash-mismatch), `findProxy` (renamed proxy recovered by hash only).
- `src/main/proxies.ts` (additive): `recordProxyBinding` / `readProxyBindings` store `bindings.json` in the proxies folder, keyed by original hash; protected items return false and get no plaintext record; `pruneProxies` skips the file. `prepareProxy` and the encoders are unchanged (no second pipeline).
- `test/ingest-proxies.test.ts`: 5 tests (missing original, hash mismatch, rename, malformed input, re-bind after offload).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/ingest-proxies.test.ts`: 5 pass, 0 fail.
- `npm run typecheck`: clean.

## Not done
- Nothing calls `recordProxyBinding` yet: the prepare step (`src/main/library/prepare.ts`) does not hold the offload hash or reel/TC, so wiring it needs the offload report to flow into prepare. Follow-up needed.
- `recordProxyBinding` fs path has no test (proxies.ts pulls in Electron modules); only the pure logic is tested.
- Full suite not run (not the last A feature of the stage as far as known).

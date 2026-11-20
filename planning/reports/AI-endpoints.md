# AI-endpoints (LA-3 / AI-P)

Agent: Claude
Result: done

## Audit (checkpoint 1): gaps before this task
- `cleanBaseUrl` (src/shared/assistant/cloud.ts) accepted `https://` to ANY host: LAN (10/8, 172.16/12, 192.168/16), CGNAT, link-local/cloud metadata (169.254.169.254), IPv6 ULA/link-local, IPv4-mapped IPv6, `*.local`/`*.internal`, single-label names.
- It accepted http only for loopback (fine) but had no separate "local" check for llama-style endpoints.
- Stored entries from before any policy were used as-is at request time.
- No explicit opt-in gated "Test connection" existed.
- Already good: `redirect: 'error'` on the cloud fetch, per-request consent dialog, no key in URL (credentials/query rejected), llama binds 127.0.0.1 with bearer + Origin gate (localServiceAuth.ts, unchanged).

## Change (checkpoint 2)
- New `src/main/ai/endpointPolicy.ts` (pure, no DNS): `classifyEndpoint` (cloud = https + public host; loopback = 127/8, ::1, localhost), `classifyLocalEndpoint` (loopback only), `endpointRefusalMessage`, `testEndpointConnection` (keyless GET, `redirect:'error'`, refuses unless `optIn === true`, policy-checked first).
- `src/main/ai/cloud.ts`: `saveCloudKey` refuses non-allowed endpoints; `run()` re-checks the stored endpoint before building the request.
- Existing behaviour kept: http loopback still allowed for local gateways/test fixtures.
- Known limit: no DNS resolution, so a public-looking name that resolves to a private IP (rebinding) is not caught; the main-process fetch has no hook for that without a custom dispatcher. Deferred risk.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/cloud.test.ts test/llama.test.ts test/localServiceAuth.test.ts`: 41 tests, 41 pass, 0 fail (3 new endpoint-policy tests in test/cloud.test.ts).
- `npm run typecheck`: clean.
- `npm test`: tests 6242, pass 6232, fail 0, skipped 10.
- `npm run build`: ok.
- MAP not regenerated (one new main file; other lanes' MAP changes pending).

## Follow-ups
- UI wiring of "Test connection" (renderer + IPC) is not done; the API exists and refuses without opt-in.
- DNS-rebinding defence (resolve-then-pin) as a future hardening task.

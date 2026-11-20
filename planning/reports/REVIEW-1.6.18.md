# REVIEW-1.6.18

Agent: Claude
Result: partial (security pass of AI credentials/endpoints/OpenAI/search done, one fix applied; whole-stage commit-by-commit review of CE-*, UI and Library items not completed this session)

## Scope covered
AI-registry, AI-credentials, AI-endpoints, AI-openai, AI-adapters, AI-provider-ui (reports all `Result: done`), analysis-cache, SF4-index, SF4-search, CX1-search (reports done). Security-first read of `src/main/ai/cloud.ts` and `src/main/ai/endpointPolicy.ts`, the `cloud:*` IPC handlers in `src/main/index.ts`, and a grep of the analysis/search sources for network calls.

## Findings
| # | Sev | Finding | Status |
|---|-----|---------|--------|
| 1 | medium (latent: `testOpenAiCompatible`/`listOpenAiModels` are not on IPC yet) | `resolveOpenAiCompat` used the saved key with any explicit base URL, so a caller could relay the saved key to a different public https host with no key argument. | FIXED in `src/main/ai/cloud.ts`: the saved key applies only when no address is given or it equals the saved address. Test `REVIEW-1.6.18: the saved key is never sent to a different explicit address`. |
| 2 | low | Endpoint policy does not resolve DNS: a public-looking name that resolves to a private address (DNS rebinding) passes. Documented in `endpointPolicy.ts`; user must type the address. | Deferred: consider an resolved-IP check at connect time before the UI wires custom endpoints broadly. |
| 3 | low | IPv6 `2000::/3` is treated as public, including 6to4 `2002::/16` and doc range `2001:db8::/32`. Not routable to LAN in practice. | Deferred. |
| 4 | low | `removeCloudKey` does not delete `openai-models-cache.json` (model ids keyed by base URL, no keys), so a revoked provider's address stays in the profile folder. | Deferred: clear the cache entry on revoke. |
| 5 | info | No network call in analysis-cache/SF4 index/search sources (grep for fetch/request/WebSocket: none). Keys never reach the renderer (`cloud:status` returns booleans; `cloud:saveKey` seals in main). Protected content refusal and per-request consent unchanged. | OK |

No critical or high findings.

## Not done (needs a follow-up session)
- Commit-by-commit review of the remaining 1.6.18 core-editing (CE-*) and UI items against their acceptance, and the GPL-model check on any recognition packs added in 1.6.18. Queue file: `planning/queue/` follow-up `REVIEW-1.6.18b` (see below) before QA-1.6.18.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cloud.test.ts`: tests 22, pass 22, fail 0.
- `npm run typecheck`: clean.
- `npm test`: tests 6249, pass 6239, fail 0, skipped 10.
- `npm run build`: ok.

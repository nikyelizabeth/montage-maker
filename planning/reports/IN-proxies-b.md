# IN-proxies-b — record proxy bindings from the Library prepare step

Agent: Claude
Result: partial (hash binding done; reel/TC capture needs a follow-up)

## What
- `src/shared/ingest/proxyBinding.ts`: new pure `bindingMetaFor(asset, sourceKey)`: content hash from `Asset.sha256` (same SHA-256 the offload report uses), lower-cased; null when no/invalid hash or when `hashSource` differs from the current source state (stale hash never bound); malformed TC dropped.
- `src/main/library/prepare.ts`: the `proxy` step now calls `bindProxy` after `prepareProxy`. It skips protected paths (and `recordProxyBinding` also refuses them: no plaintext record), records nothing when there is no usable hash, and swallows errors so preparation never fails because of a binding.
- `test/ingest-proxies.test.ts`: test for `bindingMetaFor` (hash, no hash = none, stale hash = none, bad TC dropped).

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ingest-proxies.test.ts`: tests 6, pass 6, fail 0.
- Not run: full suite (not the last A feature of the stage); fs-level record/read test (`recordProxyBinding` calls `peekProxy`, which needs the Electron-backed proxy cache, so it can't run without Electron; checkpoint 3's "if it can run" condition was not met).

## Findings / deviations
- The Library `Asset` has no reel or start-TC fields and `probeMedia` doesn't return them, and offload reports are not linked to assets. So prepare-after-offload binds by hash now; reel/tcStart are passed only if an asset ever carries them. Not invented.
- Prepare without offload/hash data: unchanged (no binding, no error).
- The prepare-step wiring itself (`bindProxy`) has no automated test (it needs Electron); only the pure helper is covered.

## Follow-up
- Capture reel (ffprobe `reel_name` tag / folder name from the offload `organisedPath`) and start TC in `readDetails` + an additive optional field on `Asset` (src/shared/library.ts, outside this task's Owns). Needs its own queue task.

Commit: see CODEX-LOG.md

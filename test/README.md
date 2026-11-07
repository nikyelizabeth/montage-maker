# test module contract

## Purpose and ownership

Isolated deterministic product, native and contract verification. Ownership: Feature owners and QA maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

ts-hooks.mjs; *.test.ts; native/*.test.ts. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Product public/test-hook contracts and test fixtures; product code never imports tests. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

Use TEMP isolated MONTAGE_USER_DATA/MM_DATA; never real profiles; never quarantine safety/encryption/recovery tests; quote actual results. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm test; npm run test:native when applicable; targeted tests while editing. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Leaked handles, timeout, native device contention, shared fixtures; preserve failures and reproduce sequentially before claiming environment-only issue. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

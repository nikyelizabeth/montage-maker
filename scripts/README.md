# scripts module contract

## Purpose and ownership

Deterministic development/build checks and artifact preparation. Ownership: Build/release tooling maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

build-native.mjs; dist.mjs; check-boundaries.mjs; docs-map.mjs. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Node/toolchain APIs and read-only product inventory; product runtime never imports build tools. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

No implicit installs/purchases/publication; deterministic check output; never edit stable checkout manually; release-auto alone publishes. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm run lint:boundaries; npm run docs:map:check; node --import ./test/ts-hooks.mjs --test test/architectureScaffolding.test.ts. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Platform path/case issues, generated drift, unbounded traversal; test fixtures and check modes before changing shared files. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

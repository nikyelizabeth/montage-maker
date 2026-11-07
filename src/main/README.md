# src/main module contract

## Purpose and ownership

Authorized platform services, persistence, jobs and media/audio brokers. Ownership: Main-process service/security maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

index.ts; ipcGuard.ts; ipcLock.ts; projects.ts; audioService.ts; render.ts. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Shared contracts, main service APIs and authorized platform/native adapters; never import renderer/UI or preload implementations. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

Main revalidates authorization; preserve profile/hidden/decoy boundaries; protected data never enters plaintext disk/shared cache; video-only never starts audio; no raw arbitrary renderer paths. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm run typecheck; targeted service tests; full npm test/build at task gate; native tests for audio changes. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Lock races, stale generations, failed writes, process death, unsafe cleanup; trace input/output authority and recovery before edits. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

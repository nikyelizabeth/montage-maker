# src/renderer module contract

## Purpose and ownership

Studio views, interaction state and preview presentation. Ownership: Studio UI maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

src/App.tsx; src/store; src/navigation (the only place page/studio state changes, see its README); src/components/InspectorShell.tsx; src/preview. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Shared pure contracts, React and guarded preload APIs; never direct main/native implementation imports. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

View switching does not mutate content; Quick mode never hides data; commands own undo; accessible focus and real controls; locked/private content not retained in previews. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm run typecheck; relevant model/UI tests; npm run build; planning/app harness on isolated data. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Stale async completion, focus/undo collisions, detached-window drift, hidden unfinished controls; read shared model/Inspector contract and verify real app behavior. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

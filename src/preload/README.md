# src/preload module contract

## Purpose and ownership

Minimal typed IPC bridge from isolated renderer to guarded main handlers. Ownership: IPC bridge maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

index.ts. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Electron bridge APIs and shared serializable types; never main/UI/native implementation imports. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

Expose least authority, not filesystem/process primitives; no secrets; main remains authorization authority. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm run typecheck; IPC/window role tests; relevant isolated app harness. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Overbroad API, sender-role mismatch, argument validation drift; inspect matching main guard and shared schema before changes. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

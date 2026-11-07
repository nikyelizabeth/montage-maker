# New native services and IPC

Date: 2026-11-06. Status category: **APPROVED IMPLEMENTATION**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

native/audio-service is C++17/JUCE and uses src/shared/audioProtocol.ts framing/validation with src/main/audioService.ts supervision. The callback contract in native/audio-service/README.md forbids locks, allocation and I/O. No Rust service is claimed by this audit.

## Decision

Rust is preferred for selected new security-sensitive services when justified; do not rewrite working TypeScript or JUCE. Pick versioned JSON schemas, FlatBuffers or Cap’n Proto from measured requirements, not fashion. Fuzz every parser of untrusted input.

## Interfaces and contracts

Framing length/type/version bounds before allocation, request identity and generation, authenticated current-user endpoint, timeouts/cancel/backpressure, negotiated compatibility, explicit buffer ownership and bounded errors. Unknown messages fail safely. Secrets/paths are brokered grants, not ambient process environment.

## Safeguards S1–S3

S1 no cross-profile grants or inherited key handles. S2 payloads reference retained output. S3 parser/version/kill/restart/rollback coverage. RT callbacks communicate through bounded queues and atomics, never blocking IPC.

## Migration and rollback

Add a new compatible service only for its bounded feature. Keep protocol adapters/version negotiation until compatibility window expires; rollout can disable writes/new capabilities while retaining read/export. A flag cannot authorize irreversible migration.

## Tests and acceptance metrics

Fuzz length/truncation/version/type/overflow, malicious frames, stale replies and shared-memory ownership. Exercise process death/hang/restart/cancel and unavailable service without video regressions. Measure IPC/copy overhead; prove no RT callback allocations/locks/I/O.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

New-service contract review; applicable engine/migration gates remain separate. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Serialization version drift, Windows pipe ACLs, shared-memory lifetime, native toolchain supply chain and sandbox broker failure modes.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

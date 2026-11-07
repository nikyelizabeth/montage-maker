# Compute coordination and lazy resources

Date: 2026-11-06. Status category: **APPROVED IMPLEMENTATION**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/main/scheduler.ts already budgets thread/memory/GPU-session wants with interactive reserves and lanes. src/main/jobs.ts schedules current work; src/shared/resources/tiers.ts describes resource tiers. audioService.ensureStarted is lazy. Session constants are planning caps, not guaranteed hardware capacity.

## Decision

Extend the existing scheduler/reporting boundary across services with priority-aware resource admission and graceful degradation. Preserve independent RT audio and recording reliability. Studios and services initialize only when used (PL-2).

## Interfaces and contracts

Resource reports identify process/generation and measured RAM/VRAM/cache use; requests declare estimate/priority/cancellability and active recording/stream safety. Grants are bounded leases; release on completion or process death. Estimates are adaptive targets, not grounds to interrupt valid work or delete state.

## Safeguards S1–S3

S1 reports/logs use opaque authorized ids and no protected names. S2 never discard retained generation outputs as cache. S3 service suspension/restoration preserves unsaved state and recoverability.

## Migration and rollback

Integrate one process at a time; compare existing scheduler performance and keep conservative fallback. Never suspend/unload active recording/stream services. Rollback restores scheduling policy without rolling back user data.

## Tests and acceptance metrics

Measure total process memory, startup, interactive response, frame/audio dropouts, encoder contention and job latency under mixed workloads. Test child death releasing reservations, no starvation, pressure fallback, low-end/no-GPU and video-only not starting audio/AI/plugins/Live.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Compatible scheduling work; no audio clock or engine replacement. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Driver resource reports may be incomplete; capacity varies with other apps. Guaranteed hardware reservations are not claimed.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

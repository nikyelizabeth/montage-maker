# Shared GPU visual operations

Date: 2026-11-06. Status category: **EXPERIMENT**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/renderer/src/preview contains the working preview compositor/filter paths; src/main/render.ts and FFmpeg graph modules export. src/shared/vor/registry.ts and plan.ts are descriptive Stage A contracts and do not switch rendering. No WebGPU/WGSL or Dawn/wgpu implementation was found in the searched product source.

## Decision

Evaluate WebGPU/WGSL as shared visual operation code, with Dawn/wgpu native candidates. Target tested visual equivalence within per-operation tolerances across backends, not byte-identical output across devices. Keep existing preview/export fallbacks.

## Interfaces and contracts

Versioned VOR operation/parameter/unit/colour/alpha/time/halo/capability descriptions feed executor-neutral plans. Device resources have owner generation, bounded lifetime and device-loss handling; unsupported operations route to explicit existing fallback, never silently disappear.

## Safeguards S1–S3

S1 protects profile-scoped GPU/CPU caches and resource reuse; clear content on lock and process loss. S2 output retention applies to generated assets. S3 parity/restore fixtures include protected projects and old files.

## Migration and rollback

Disabled prototype only; no default engine replacement. After measured G-GPU owner approval migrate individual operations behind reversible flags with compatibility paths. Device loss or unsupported hardware returns safely to tested existing rendering; preserve project content and recovery fallback.

## Tests and acceptance metrics

Use current VOR parity fixtures and documented per-op tolerances; record colour/HDR/alpha accuracy, frame pacing, render duration, CPU/GPU memory and copy counts. Test CPU/integrated/available discrete hardware, device loss, no-GPU, leak soaks and protected lock cleanup. Failed correctness or recovery blocks adoption regardless of speed.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

G-GPU (existing compositor adoption gate). Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Driver/platform variance, shader precision, text layout, transfer costs, memory pressure and missing hardware measurements. Sharing shader source alone proves neither parity nor colour management.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

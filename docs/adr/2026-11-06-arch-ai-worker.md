# Isolated adaptive AI workers

Date: 2026-11-06. Status category: **APPROVED IMPLEMENTATION**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/main/index/worker.ts already runs a CLIP worker in utilityProcess, receives checked model bytes and reports that it is not an OS sandbox. src/main/index/ortRuntime.ts loads pinned ONNX WASM runtime files. src/shared/models.ts holds model/runtime manifests. This does not establish a universal hardened AI service.

## Decision

Extend the existing worker boundary with hardware-adaptive inference, optional on-demand models, bounded cancellable jobs and measured CPU fallback. Do not start AI for unrelated photo/video/music actions. No model bundling before separate code/weights licence verification.

## Interfaces and contracts

Typed job manifest: purpose, authorized input ids/generation, model/version/hash/licence, resource request, progress/cancel, output manifest and failure. Provider adapters obey local-only mode and per-use disclosure. Cloud jobs follow the cloud-encryption ADR, never a hidden fallback.

## Safeguards S1–S3

S1 input/output/analysis remain profile-private and encrypted; model code has only job-scoped access. S2 actual generated output plus provenance retained. S3 interrupted model/job/output publication and protected restore fixtures.

## Migration and rollback

Extend adapters behind existing settings/capabilities; keep current validated local path. Abort unsupported backend/model safely; no silent cloud upload. Revert runtime selection without deleting retained outputs or stored provenance.

## Tests and acceptance metrics

Measure model/backend calibration, time to first result, throughput and RAM/VRAM against budgets; verify hash/licence failures, cancel/kill/lock/stale-generation rejection, no plaintext artifacts and output preservation. Unknown models/providers never gain permissions by prompt content.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Incremental compatible work; model licence gates and G-DATA/G-MIGRATE if persistence is replaced. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Utility process separation is not OS containment; provider confidentiality, model licence, output nondeterminism, runtime downloads and device-specific acceleration require explicit evidence.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

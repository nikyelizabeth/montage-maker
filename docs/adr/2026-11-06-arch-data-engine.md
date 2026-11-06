# Data engine and variation layer

Date: 2026-11-06. Status category: **TARGET**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/main/projectFile.ts seals one project object in a project-key MMENC2 envelope. src/shared/music/model.ts preserves unknown fields in the music section and refuses unsupported data. src/main/atomic.ts, projects.ts and Library stores are existing persistence paths. The audit found no SQLCipher/SQLite implementation in the searched source. A versioned universal operation log and variation persistence are target work, not a shipped feature.

## Decision

Build bounded transaction/model slices alongside current persistence, preserving stable identities and existing pure commands. Evaluate per-profile SQLCipher indexes and a separate encrypted blob store. Variation inheritance carries base revision, per-item overrides and explicit conflicts; changing a base cannot erase intentional overrides. Causal ordering is not a collaboration algorithm; CRDT/server-ordered/hybrid choice is deferred to web planning.

## Interfaces and contracts

Transactions have operation id/version, expected revision, validated payload, scoped authority, atomic outcome and undo metadata. Snapshots checkpoint durable operations; replay references stored nondeterministic outputs. Data-class policy distinguishes durable user data, rebuildable caches and opaque plugin bytes. See project-format-skeleton.md for PL-3 structure and compatibility.

## Safeguards S1–S3

S1: per-profile keyed blob ids and independent encryption keys, indexes, thumbnails and caches; no cross-profile dedupe or known-file equality oracle. S2: actual AI outputs plus provenance are durable. S3: large montage/encrypted Libraries/hidden-decoy/incomplete recordings and kill/restore/rollback fixtures precede gates.

## Migration and rollback

Dual-read only when each format is independently validated; writes remain with the existing path until G-DATA. Migrate copies with source manifest, verified checksums and encrypted pre-migration backups; never destructive in-place conversion. G-MIGRATE is separate even after adoption for new data. Roll back application routing only to a compatible reader; never auto-downgrade user data.

## Tests and acceptance metrics

Assert transactional all-or-nothing/undo, stable ids and variation overrides, no cross-profile equality leakage, deterministic replay where declared, retained nondeterministic output, unknown/newer refusal, interrupted-write recovery and successful encrypted backup restore. Gate reports measure open/save/query/replay latency and memory on realistic fixtures against existing behavior; thresholds come from measured budgets, never invented here.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

G-DATA for adoption for new data; separately G-MIGRATE for any existing-data conversion. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

SQLCipher protects the database, not blobs/temp/index exports/backups. Key loss, disk-full, concurrency, graph cycles, partial migrations and collaboration conflict handling remain explicit risks.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

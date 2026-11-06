# Web and desktop compatibility

Date: 2026-11-06. Status category: **TARGET**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

Electron main/preload and platform services implement native functionality; pure shared modules already define models/commands. Existing native JUCE audio, OS media access and protected local stores cannot be assumed available in a browser. The cloud-encryption ADR records future mode boundaries.

## Decision

Keep one shared core with platform adapters and two future front doors. Desktop remains primary for1.x. Native features advertise desktop/companion capability honestly. No hosted app, local API or sync implementation is authorized here.

## Interfaces and contracts

Serializable versioned operations and ids/resolvers, capability declarations, explicit device pairing and origin-checked authenticated companion requests. Reuse project/security/operation semantics; no parallel browser model or automation engine. Collaboration ordering/conflicts remain an explicit later decision.

## Safeguards S1–S3

S1 server ciphertext cannot leak per-profile asset equality/index contents; paired device grants remain scoped. S2 nondeterministic outputs sync as encrypted retained content. S3 offline/concurrent recovery and old-format compatibility before adoption.

## Migration and rollback

Today only interface-compatible changes. Future web rollout must preserve offline desktop and existing files. No account/server migration or secret upload without its gate; disabled/unavailable companion must fail clearly without erasing content.

## Tests and acceptance metrics

Contract tests across adapters, capability refusal, no open localhost API, pairing/revocation/replay/origin tests, offline/lock/decoy isolation and cloud-mode wording. Client delivery compromise and metadata leakage require explicit threat-model evidence before E2E claims.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

FP-34 unscheduled after1.0; separate web adoption/owner cost decisions. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Hosting/bandwidth/provider accounts, browser code integrity, device recovery, collaboration and legal/region decisions remain owner work; no purchases.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

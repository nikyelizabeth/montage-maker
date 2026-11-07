# Engineering scaffolding EN-1..10

Date: 2026-11-06. Status category: **APPROVED IMPLEMENTATION**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

The repo already has pure shared models, main service boundaries, native audio README and targeted tests. package.json/build scripts and existing notices govern current dependencies. Generated module map, universal boundary ratchet, complete flag registry and full SBOM are queued work, not claimed present.

## Decision

EN-1/2 establish directional contracts and fresh module map without mass restructure. EN-3 is one policy with distinct durable-data/cache/opaque-state implementations. EN-4 version/deprecation ownership. EN-5 local redacted tracing off the RT callback. EN-6 offline flags and kill switches. EN-7 optional entitlements only. EN-8 golden lab. EN-9 recoverable signed updates at commercial gate. EN-10 reviewed pinned supply chain.

## Interfaces and contracts

Dependency direction: pure core below data/media/render/audio/AI/security adapters below studios; central authorization/media/project paths cannot be bypassed. New violations fail once the area is clean; historical debt is recorded. Module contracts list public interfaces/allowed-forbidden dependencies/invariants/tests/failures. Format policy distinguishes opaque plugin state (never internally migrated) and disposable caches (rebuild).

## Safeguards S1–S3

S1 redaction excludes hidden-profile ids, media/keys/prompts. S2 preserve actual outputs through flag retirement. S3 golden/restore/update drills include realistic protected data. Offline entitlements must allow unrestricted suite operation when absent; no paid checks inside creative engines.

## Migration and rollback

Warn then enforce per area, with ratchet against new violations. Flags never block existing read/export or substitute for migration approval. Remove old code only after gates/compatibility/recovery no longer need it. App rollback never auto-rolls user data back.

## Tests and acceptance metrics

Map freshness/cycle/import rules, real per-module docs, compatibility tests, tracing secret scans, offline flag/entitlement behavior, golden tolerances on available hardware, backup restore and update interruption tests. Supply-chain checks cover JS/native/vendored/models/installer/build tools. Quote actual output; no invented health baselines.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Incremental enforcement by clean area; data/engine production gates remain mandatory. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Overbroad enforcement can freeze legitimate work; use bounded adoption and evidence. Signing/licences and support-policy choices remain owner decisions.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

# Security policy and supervision

Date: 2026-11-06. Status category: **APPROVED IMPLEMENTATION**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/main/ipcGuard.ts, ipcLock.ts, profileContext.ts, protectedPaths.ts and protected audio stores enforce existing boundaries. audioService.ts has handshake, timeout, bounded restart/backoff and environment allow-list. Existing index worker explicitly is not an OS sandbox. Full hardened plugin/source containment is future RH-2 work.

## Decision

Share policy and lifecycle contracts, not a single identical sandbox. Plugins, browser sources, extensions, parsers and AI workers have different compatibility/trust needs. Default deny ambient filesystem/network/key access; broker explicit grants and supervise crash/hang recovery.

## Interfaces and contracts

Service manifest declares purpose, capabilities, profile scope, allowed inputs/outputs, resource limits, lifecycle states, health/heartbeat and restart budget. Source failover states preserve recording independently of broadcast; incident logs redact protected names/content. Stop/panic and lock revocation remain independent.

## Safeguards S1–S3

S1 separate profiles/key domains/caches including decoy and hidden data. S2 preserve actual outputs. S3 restore and failover tests include incomplete recordings and interrupted migration. Never trust renderer role alone instead of main authorization.

## Migration and rollback

Add containment incrementally per platform and record actual supported strength. Trusted user elevation is explicit/revocable; never silently downgrade Sandboxed. Keep compatible existing engine recovery; failure blocks the risky feature, not project recovery.

## Tests and acceptance metrics

Adversarial IPC/file/network/process tests, no inherited handles/keys, child/restart limits, lock/decoy revocation and output validation. Kill/unplug/disk-full/hang tests require playable recording through failure and independent broadcast recovery. Verify no plaintext protected disk/shared cache artifacts.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Per-service containment review; no weakening existing privacy/recording gates. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Process separation does not equal an OS sandbox; plugin compatibility and platform containment gaps must be labelled and may block protected use.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

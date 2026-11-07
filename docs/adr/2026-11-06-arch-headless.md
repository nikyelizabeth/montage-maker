# Headless core and capability contracts

Date: 2026-11-06. Status category: **TARGET**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

Existing pure shared command/render descriptions and native/audio-service headless tests can run without a UI. src/main render/jobs paths still integrate application services. No comprehensive supported public CLI/local API is established by this audit.

## Decision

Use exactly the same project, operations, security and engine implementations for CLI/batch/headless execution. Start with bounded commands when their engines exist, never a second automation stack.

## Interfaces and contracts

Each operation declares display/GPU/audio-device/native-plugin/network/local-hardware needs, accepted input/output schema, authorization scope, resource/cancel behavior and version. Runner resolves capabilities and refuses unsupported requests before mutation. API disabled by default; explicit enablement plus authentication, origin/transport policy, replay protection and operation allow-list are required.

## Safeguards S1–S3

S1 identical profile unlock/hidden/decoy/media-broker restrictions to GUI; no command-line secrets or unrestricted file APIs. S2 retained result semantics identical. S3 headless save/kill/restore and newer-file refusal match desktop.

## Migration and rollback

Implement compatible commands behind the normal app services. API remains off unless explicitly enabled; disabling leaves local projects usable. No headless path can auto-migrate a project or bypass the owner gate.

## Tests and acceptance metrics

Desktop/headless contract-equivalence fixtures, missing-capability fail-before-write, authentication/replay/lock/decoy tests, bounded malformed requests, cancel/restart and output hashes. Measure startup/memory and avoid starting audio/AI/plugins unless required.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

PL-1 incremental implementation stages; local API disabled by default; applicable migration gates. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Background authorization lifetime, automation credentials, native-device availability and GUI-only operations must be explicit; no remote control without authorization.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

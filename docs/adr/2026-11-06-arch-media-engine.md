# Native media service

Date: 2026-11-06. Status category: **EXPERIMENT**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/main/ffmpeg.ts, audioDecode.ts, proxies.ts, mediaProtocol.ts, frameStrip.ts and render.ts implement current subprocess/media access paths. Native JUCE audio is already separate. No libav media service was found in the searched product source.

## Decision

Evaluate a bounded libav-based decoding/metadata/scrub/cache/conform service only against demonstrated current limitations. Keep FFmpeg compatibility and codec behavior. Shared memory is transport, not a promise of zero-copy GPU delivery.

## Interfaces and contracts

Versioned request ids/generations, validated asset capabilities, bounded decode ranges and frame buffers, explicit pixel format/colour/timebase, ownership/release and cancellation. Main brokers authorized media; worker gets only granted inputs. No arbitrary renderer filesystem path access.

## Safeguards S1–S3

S1 caches and buffer lifetimes are profile-scoped; lock revokes media grants. S2 preserve derived outputs. S3 covers old codecs/VFR/protected assets, damaged media and recovery fixtures.

## Migration and rollback

Prototype disabled, compare same inputs and machine. G-MEDIA owner brief must show benefit and safe fallback before production routing changes. Adopt per capability with flags and retain old implementation; stale/failed worker replies cannot replace newer UI or render jobs.

## Tests and acceptance metrics

Measure seek p50/p95, decode throughput, end-to-end frame delivery, CPU copies/GPU uploads, memory and startup versus existing paths. Require codec/container/VFR/colour/audio sync compatibility, crash restart/cancel/lock/disk-full behavior and no protected plaintext disk/shared-cache artifacts.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

G-MEDIA. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Untrusted codec parsers, libav build/licence obligations, sandbox differences and hardware-specific paths. No codec/default/build change for licensing reasons without owner decision.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

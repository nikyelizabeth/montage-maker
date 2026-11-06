# Authoritative timing and synchronized events

Date: 2026-11-06. Status category: **TARGET**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/shared/music/timebase.ts, automation.ts, midiClock.ts and native/audio-service callback already implement explicit timing contracts. Montage legacy clip positions use seconds. audioService and bounded MIDI queues isolate renderer/control work from callbacks.

## Decision

One synchronized event model with declared units and stable item ids across studios. JUCE remains authority for real-time music where appropriate; silent video stays independent and never starts audio solely to obtain a clock.

## Interfaces and contracts

Events carry document/item ids, explicit sample/tick/frame timebase, anchor and generation. Conversion uses rational fps and tempo maps; loops/seeks cancel old generations. Control status can be coalesced; safety/recording failure cannot be silently dropped. Network/central event bus never lies on the RT callback path.

## Safeguards S1–S3

S1 event metadata is authorized/profile-scoped. S2 replay references stored outputs. S3 realistic long projects, tempo/loop changes and old-format preservation.

## Migration and rollback

Add typed adapters without converting old projects. Any persisted conversion is copy/verify/backup under G-MIGRATE. Keep existing audio transport authority and proven callback path; unsupported conversion refuses instead of guessing units.

## Tests and acceptance metrics

Canonical tempo/rational-fps fixtures, block-size independence, seek/loop/cancellation, drift and A/V parity measurements, timestamp staleness/refusal and long-soak dropouts. Verify actual callback allocation guard and no waiting on renderer/IPC/network/disk.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Contract work; existing JUCE clock remains authoritative; engine replacement gates still apply. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Hardware clock drift, physical MIDI latency and cross-device calibration cannot be solved by timestamp declarations alone; report measured vs uncalibrated paths.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

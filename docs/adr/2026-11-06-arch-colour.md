# Colour management

Date: 2026-11-06. Status category: **EXPERIMENT**. Authoritative source: [target architecture](../roadmap/ARCHITECTURE-TARGET-2026-11-06.md). Categories describe the current step, not pre-approval of a later production migration.

## Current state (source audit)

src/shared/colour/policy.ts and VOR picture-format metadata exist; src/main/hdr.ts and current FFmpeg/preview paths handle existing formats. No OCIO implementation was found in the searched product source. Existing HDR/export defaults remain authoritative.

## Decision

Evaluate OpenColorIO as the central transform foundation, with ICC/display transforms, calibration, HDR output and source/export metadata. OCIO alone is not the complete colour pipeline; GPU textures require explicit transforms.

## Interfaces and contracts

Declare source/working/display/output spaces, transfer/primaries/range, precision and alpha convention. Transform identity includes config/version/hash and display intent. All studios share the same contract and validated CPU fallback; no per-studio silent colour conversion.

## Safeguards S1–S3

Protected image buffers/LUT references/previews stay in profile scope (S1). Retain actual derived results and colour provenance (S2). Old-project reference charts are required for S3.

## Migration and rollback

First evaluate charts and adapters without changing old project interpretation. Introduce explicit versioned transforms only after parity and owner-approved affected engine gates. Preserve previous settings/config and read path; never reinterpret existing projects silently.

## Tests and acceptance metrics

Reference charts measure Delta E, PQ/HLG code values, alpha edges, gamut mapping and metadata round-trip; use documented tolerances from readiness/per-op contracts. Compare preview/Image/Video/export with CPU and available GPU paths. Measure transform latency/precision and display fallback; label untested displays.

These are future acceptance requirements. This documentation task ran no new engine benchmark and claims no passing runtime adoption test. Compare against recorded baseline on the same machine/fixtures; list unavailable hardware honestly.

## Gate

Shared-colour evaluation acceptance; G-GPU/G-MEDIA additionally apply if replacing those working engines. Gate work produces a measured decision brief, logs **needs owner**, and stops that dependent line until explicit owner approval is recorded. Target approval and a feature flag are not gate approval. Music Studio1.6.7..1.6.12 and existing release workflow remain undisturbed.

## Risks

Config/font/LUT redistribution licences, display calibration availability, HDR OS behavior and unsupported formats need evidence and owner/legal review where applicable.

No unrelated engine rewrite, purchase, dependency installation, legal conclusion or production migration occurs in this ADR.

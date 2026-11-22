# Task

Status: queued
Model: haiku
Id: SFX-search
Release: 1.8.9
Lane: A
Size: medium
Owns: src/main/library/ (query additions only), src/shared/library.ts (additive), src/renderer/src/components/ (candidate list), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no new index, marketplace, auto-download or purchase
Tests: npm run typecheck; library search tests; two-profile isolation test; npm test; npm run build
Depends: Foley-record
Output: validated SHA(s), planning/reports/SFX-search.md

## Goal
For a marker/cue, show SFX candidates from the existing profile-scoped Library search (name/tags/category/duration) with preview; keep asset attribution and licence metadata visible. Journey: J4.

## Checkpoints
1. Audit Library search fields and preview path. Done when listed.
2. Marker-linked candidate query + preview. Done when tests prove candidates come only from the active profile (hidden/decoy/second profile excluded), protected assets preview without plaintext on disk, and licence/attribution fields show.
3. Help page + screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: SFX-search ... (Claude)`.

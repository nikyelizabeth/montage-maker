# Task

Status: queued
Model: sonnet
Id: L-voice-adapter
Release: 1.8.11b
Lane: A
Size: small
Owns: src/shared/ voice/variation references; src/main/ authorized dubbing job adapter; src/renderer/src/ voice assignment; test/ consent fixtures; docs/help/video/localized-voices.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; existing consent/cloud/locked-job tests; assignment tests and protected-derivative scans
Depends: R-release-1.8.11 (part A) done; 1.8.10 Advanced AI dubbing and 1.8.9 Audio post-production adapters complete
Output: commit SHA(s) + planning/reports/L-voice-adapter.md

## Goal
Assign imported/recorded authorized voice-over or approved dubbing outputs through the EXISTING take/job system, not a second recorder/provider. Store rights/consent status, provenance, recipe AND the actual nondeterministic output. Never unauthorized imitation/cloning. Journey: J3 voice delivery.

## Numbered checkpoints
1. Audit (shared).
2. Voice assignment. Done when: missing/revoked consent is denied; exact data/provider/cost shown before any opt-in upload; default/cancel causes no network; lock/stale completion rejected; reopen retains output/recipe/original; no protected plaintext derivative; a refusal leaves the imported-voice path usable.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Licence-blocked provider/model: keep the interface, add a DEFERRED-FEATURES row, say so in the report (never call dubbing implemented).

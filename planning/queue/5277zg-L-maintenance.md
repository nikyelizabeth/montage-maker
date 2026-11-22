# Task

Status: queued
Model: haiku
Id: L-maintenance
Release: 1.8.11b
Lane: A
Size: small
Owns: docs/DEBT.md; docs/FLAGS.md; one bounded audited localization adapter/tests
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; npm run health:check; npm run lint:boundaries; affected tests
Depends: L-change-tracking-voice-mix; L-rtl-studios
Output: commit SHA(s) + planning/reports/L-maintenance.md

## Goal
MT-1: resolve ONE relevant measured debt item only if justified (D-003/D-007 are candidates, not authorization for a broad refactor); otherwise record "no relevant entry". MT-3: review the localization flags (owner/purpose/retirement evidence); never remove a recovery fallback, no age-based removal.

## Numbered checkpoints
1. Audit (shared).
2. Maintenance. Done when: measured duplication/boundary/complexity improvement preserves behaviour, or an evidence-backed skip is written; no NEW serious health regression; each temporary flag has retirement criteria.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).

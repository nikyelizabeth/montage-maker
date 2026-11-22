# Task

Status: queued
Model: haiku
Id: L-benchmark-voice-mix
Release: 1.8.11b
Lane: A
Size: small
Owns: docs/benchmarks/; docs/journeys/; docs/HEALTH.md; existing benchmark fixtures/harness
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; npm run bench:budgets; applicable journeys/benchmark harness
Depends: L-help-demo-voice-mix
Output: commit SHA(s) + planning/reports/L-benchmark-voice-mix.md

## Goal
Measure language mix render/export, stale-impact with voice/mix items and RTL responsiveness on low/mid tiers with realistic many-language/large-project fixtures; compare with the latest same-studio baseline and 5252 results; record output text/audio parity, versions/hashes/settings/steps/time/resources/workarounds. No source-audit-based scores.

## Numbered checkpoints
1. Audit (shared).
2. Measure. Done when: markdown + JSON results list commands/metrics and tested vs unverified hardware; no regression vs baseline (absent baseline = unknown); comparisons internal, no installs/accounts/purchases; journey status first.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).

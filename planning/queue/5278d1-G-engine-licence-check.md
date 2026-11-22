# Task

Status: queued
Model: sonnet
Id: G-engine-licence-check
Release: 1.8.11f
Lane: A
Size: small
Owns: docs/ engine plugin licence notes (new files); planning/roadmap/DEFERRED-FEATURES.md (rows); planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; src/ product code
Tests: docs:map:check
Depends: QA-1.8.11e done
Output: commit SHA(s) + planning/reports/G-engine-licence-check.md

## Goal
Before any bridge code: for Unity, Unreal and Godot record the plugin/package terms (editor plugin distribution, bundled native code, trademark use, marketplace rules) with source URL and retrieval date, classified verified / uncertain / untested. No legal conclusions. Anything unclear or needing a purchase/account/agreement becomes a DEFERRED-FEATURES row (feature, reason, what unblocks it, owner decision needed) and its bridge task is skipped. Addendum row: Later engine bridge plugins (licence gate).

## Numbered checkpoints
1. Audit (shared).
2. Notes. Done when: one note per engine; each bridge in G-engine-bridges is marked `go` or `deferred` with the evidence; owner-needed items listed in the report.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

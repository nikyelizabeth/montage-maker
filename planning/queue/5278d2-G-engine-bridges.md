# Task

Status: queued
Model: sonnet
Id: G-engine-bridges
Release: 1.8.11f
Lane: A
Size: large
Owns: src/main/ send-to-engine adapter on the existing sendTo foundation (new files); src/shared/ bridge manifest; separate folder bridges/<engine>/ for the small engine-side import scripts (text/source only, no SDK files); test/ bridge tests; docs/help/audio/engine-bridges.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; engine SDK files; native RT audio
Tests: npm run typecheck; new test/engineBridge*.test.ts; npm test + build before last commit
Depends: G-engine-licence-check (per engine `go` only); G-engine-profiles
Output: commit SHA(s) + planning/reports/G-engine-bridges.md

## Goal
One-click "send into <engine> project" for each engine marked `go`: export to the project's asset folder using the engine profile, write the bridge manifest, and ship a tiny importer script (source) the user installs themselves. Mirage never auto-installs into an engine, never launches the engine, and keeps working with no engine present. Per-engine version support list and a maintenance note per engine. Engines marked `deferred` are skipped (row exists). Addendum row: Later engine bridge plugins.

## Numbered checkpoints
1. Audit (shared). Split per engine if more than 3 hours remain (new queue file 5278d2a, d2b...).
2. Bridge per `go` engine. Done when: target-folder picker validates it is an engine project folder (marker files) and refuses otherwise; send writes only inside the chosen asset folder; re-send updates by asset id without duplicates; failure leaves the engine folder consistent (atomic per-asset writes); importer script tested syntactically and against a fixture folder (engine itself not required; untested-in-engine is labelled).
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

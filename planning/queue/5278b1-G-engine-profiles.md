# Task

Status: queued
Model: sonnet
Id: G-engine-profiles
Release: 1.8.11d
Lane: A
Size: medium
Owns: src/shared/ engine profile data (new, via registerGameExportProfile); src/main/ profile writers (engine metadata sidecars); test/ engine profile tests; docs/help/audio/engine-profiles.md; docs/ engine format notes
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; engine SDK files; export defaults
Tests: npm run typecheck; new test/gameEngineProfiles*.test.ts; npm test + build before last commit
Depends: QA-1.8.11c done
Output: commit SHA(s) + planning/reports/G-engine-profiles.md

## Goal
Unity, Unreal and Godot export profiles as data on the existing GameExportProfile registry: folder layout, naming, rates, loop/BPM import metadata (Godot `.import`-friendly loop/BPM/bar fields, Unity-friendly folder + naming, Unreal-friendly naming + sample-rate rules), plus a generic "any engine" profile. Files + metadata only; no engine plugin, no SDK. Addendum row: G2 engine export profiles.

## Numbered checkpoints
1. Audit (shared). Record each engine's documented import rules with source URL and date; mark unverified assumptions.
2. Profiles. Done when: each profile renders the 20-asset fixture from G1 to the engine layout; sidecar metadata matches a written schema; adding a fourth profile needs data + tests only (proved by a test-only profile); unknown profile id in a project falls back safely.
3. UI. Done when: profile picker reuses the G1 export section, Ctrl K entries, all themes once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

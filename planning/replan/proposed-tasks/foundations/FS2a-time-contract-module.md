# Task (PROPOSED — not queued; needs owner "yes" on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places it)

Status: proposed
Model: opus
Agents: claude-opus
Id: FS2a-time-contract-module
Release: Foundations Stage 2 (private)
Lane: A
Size: medium
Depends: FS1z-stage1-exit-evidence
Owns: src/shared/time/ (new facade), test/time*.test.ts, docs/MAP.md (regenerate), planning/reports/FS2a-time-contract-module.md
Must-not-touch: saved project shape, RT audio thread, export pipeline behaviour
Tests: new test/timeContract.test.ts; existing timebase/combinedAxis tests; npm run typecheck

# Goal
One authoritative time-conversion contract (samples ↔ beats/ticks + tempo map ↔ rational frames/timecode ↔ seconds) with explicit musical vs absolute anchoring, as a facade over existing `timebase.ts` / `combinedAxis` code.

## Size / risk · adapter · rollback
Medium · Medium (sync bugs). Adapter: facade re-exports existing functions; callers migrate one file per commit. Rollback: facade only, delete imports.

## Checkpoints
1. Inventory every time conversion in src/shared + src/renderer (Explore agent); table in report. Done when table exists.
2. Facade module + contract README (units, ε, rounding rules). Done when typecheck clean.
3. Property tests: round-trips within documented ε; 23.976/29.97 rational rates; tempo change moves beat-anchored items only. Done when tests pass (quote counts).
4. Migrate Music Video callers to the facade. Done when existing tests + 3462i-relevant tests unchanged-green.

## Go/no-go
Property tests green; no project format change; no regression in Music Video sync tests.

## Manager decisions already made
- Facade, not rewrite. No new anchor fields beyond FC3's optional ones.

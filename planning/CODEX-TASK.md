# Task (PROPOSED â€” not queued; manager places after RESEARCH-free-instrument-sound-libraries)

Status: done
Model: sonnet
Agents: claude, cursor
Id: FIL-SAMPLER-1-raise-zone-limit
Release: music / factory library (proposal)
Lane: A
Size: medium
Depends: RESEARCH-free-instrument-sound-libraries (done); existing LiveSamplerSource / samplerPatch
Owns: src/shared/audioProtocol.ts (MAX_SAMPLER_ZONES), native/audio-service/src/SourceHost.h (kSamplerMaxZones), matching tests, docs contract note
Must-not-touch: new sampler architecture; product content packs; queue promotion
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/*sampler*; native sampler zone tests if present

# Goal
Raise the sampler zone cap from **64** so Meta Pianoâ€“class SFZs (hundreds of regions) and Salamander-scale maps can load. Keep a hard max with documented RAM/load-time budgets. Do **not** redesign the sampler.

## Checkpoints
1. Choose new limit (recommend **1024**, or **512** if RAM evidence prefers) with written budget: max zones Ã— typical clip size estimate. Done when: decision recorded in report + code constant single source of truth (shared â†” native match).
2. Update MAX_SAMPLER_ZONES / kSamplerMaxZones + fail messages; tests cover old 64 fixtures still pass and a >64 region patch loads up to the new cap. Done when: quoted test output.
3. Document in module README/contract: unsupported SFZ opcodes unchanged; zone raise is capacity only.

## Manager decisions already made
- No new sampler architecture (factory brief).
- Sparse factory maps may ship before this if needed; this unblocks full maps.

## Manager 2026-11-10 04:00
Placed from planning/replan/PLACEMENT-PLAN.md (start-now, version-independent).

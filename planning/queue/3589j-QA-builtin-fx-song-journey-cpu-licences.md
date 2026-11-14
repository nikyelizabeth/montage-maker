# Task

Status: queued
Model: sonnet
Agents: claude
Id: QA-builtin-fx-song-journey-cpu-licences
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, NATIVE-builtin-fx-parametric-eq, NATIVE-builtin-fx-dynamics-truepeak-sidechain, NATIVE-builtin-fx-delay-reverb-chorus, NATIVE-builtin-fx-saturation-utility, FEATURE-builtin-fx-automation-presets, UI-builtin-fx-editors-dynamics-time
Owns: test/ (journey + budget tests), planning/app/checks/ (new song-with-fx check), docs/DAW-FEATURE-MATRIX.md (rows E), docs/THIRD-PARTY-AUDIO.md, docs/help/ (music effects page: final pass), planning/reports/QA-builtin-fx-song-journey-cpu-licences.md
Must-not-touch: native/ DSP code, renderer UI (findings become fix tasks), native/third_party
Tests: typecheck; full npm test; `npm run test:native` via planning/hw.ps1 test-native; npm run build; the new harness check

## Goal
Close PLAN-DAW-built-in-effects: prove a musician with NO plugins installed can mix a song with built-in effects and export it, with offline == live, inside the CPU budget, licence-clean.

## Checkpoints
1. Journey: harness check `song-with-builtin-fx` on a COPY of a fixture project (never the shared fixture): 4 tracks + master; EQ + compressor on vocal, gate + saturation on drums, synced delay + reverb on a bus, true-peak limiter on master; one automated EQ band; save, reopen, export mix. Done when: the export succeeds (no 'Saved insert effects' refusal), the exported file's true peak <= ceiling (measured with the engine meter), and reopen restores every insert and the automation lane. Screenshots committed (git add -f).
2. Parity: the same project rendered offline and played through the real-time null device gives bit-identical output (or the documented tolerance from 3589a). Multicore 0/1/N workers bit-identical if MC2 is on develop.
3. CPU table: per-type, per-instance CPU at 44.1/48 kHz and 64/128/512 frames, plus the journey project's total, measured on a quiet PC (create planning/QUIET per rules or mark numbers "contaminated"). Done when: the table is in the report and any type over its budget has a fix task.
4. Licences: docs/THIRD-PARTY-AUDIO.md has a row per built-in effect (own code + any public-domain/permissive reference); no GPL source. Help page final pass (truthful list of effects, presets, automation). DAW-FEATURE-MATRIX rows E ("Inserts…", "Built-in effects", "Bus/sidechain…") updated with evidence and release 1.6.11.
5. Report, Status: done. Any failure becomes a follow-up `3589j<letter>-…` queued before 3590.

## Rules
Never quarantine parity, recovery or encryption tests. Hardware/harness via planning/hw.ps1. In-app checks copy fixtures to a temp folder first.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Sonnet: measurement + docs, no DSP authoring. Reviews of native/RT work use sonnet per CURRENT-RULES.

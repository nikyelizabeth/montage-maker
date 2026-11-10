# Task (PROPOSED — not queued; align with 3489g / DAW-GAP-SL2)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: FIL-SYNTH-1-polysynth-factory-presets
Release: music / factory library (proposal)
Lane: A
Size: medium
Depends: PolySynth engine; 3489g or DAW-GAP-SL2 if overlapping — merge rather than duplicate
Owns: preset JSON for PolySynth / drum rack synth kits, provenance docs (reproducible params), browser tags
Must-not-touch: sample library binaries (FIL-FACTORY-1); purchases
Tests: preset load unit/harness; typecheck

# Goal
Author a distinctive **factory preset bank** for built-in synthesis: synth bass, analog leads, pads, electronic percussion, sub, plucks, synth brass, atmospheres, risers/sweeps, FX. Zero/near-zero sample storage. Document reproducible parameters for each preset (provenance).

## Checkpoints
1. Preset schema + 20–40 presets covering the categories above. Done when: each preset loads in Music Studio path; list in report.
2. Tag for library search / Ctrl+K when SL4 lands. Done when: discoverable or follow-up named.
3. Feature-flag any preset whose device is not built yet. Done when: no fake-done UI.

## Manager decisions already made
- Synthesis first for electronic categories (factory brief).
- Do not duplicate 3489g work — manager merges Owns if both queued.

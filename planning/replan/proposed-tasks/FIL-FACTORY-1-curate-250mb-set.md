# Task (PROPOSED — not queued; manager places after 3489e allowlist)

Status: proposed
Model: sonnet
Agents: claude
Id: FIL-FACTORY-1-curate-250mb-set
Release: music / factory library (proposal)
Lane: A
Size: large
Depends: 3489e / DAW-GAP-SL1 licence manifest+CI; RESEARCH-free-instrument-sound-libraries; FIL-SAMPLER-1 **or** sparse maps ≤64 zones
Owns: factory content directory + per-file manifest rows, derived Mirage patch JSON, credits stubs, packaging scripts (npm run), tests for manifest-check
Must-not-touch: Philharmonia; Pianobook; Marie Ork; VPO unless every sample traced; purchases; unclear Freesound
Tests: npm run content:manifest-check (or successor); typecheck; sampler load of each factory patch

# Goal
Curate the **≤250 MB compressed** factory sound set from the research recommendation (Meta/FreePats/Karoryfer/VSCO/VCSL subsets + own synth kits). Prefer FLAC; dedupe weak layers. Record separately: compressed size, installer impact, installed disk, and leave RAM/load for FIL-EVAL-1. Expand toward 500 MB only with measured justification.

## Checkpoints
1. Staging download **outside repo**; verify each package LICENSE vs research table; write approval rows. Done when: every file has allowlisted licence + sha256.
2. Build sparse/full SFZ→patch maps within zone cap; copy only approved files into content root; manifest CI green. Done when: compressed size ≤250 MB (or ≤500 MB with written measurement justification).
3. Wire browser/library discovery for factory instruments; help/credits stub. Done when: harness lists instruments; no unapproved file in tree.

## Sources (from research)
- Priority: FreePats Spanish guitar; Meta CC0 subsets; Karoryfer CC0 (not Marie Ork); VSCO/VCSL CC0 subsets; own rendered drums/FX.
- Full Meta WAV / Salamander / VCSL Keys → optional packs, not factory unless measured.

## Owner decisions binding
- 250 MB target / 500 MB max compressed factory (2026-11-10 00:49).
- Synthesis-first for electronic categories.
